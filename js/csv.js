import { isISO } from './dates.js';
import { CURRENCIES, amountText, parseAmount, toLatinDigits } from './money.js';
import { cleanPhone } from './phone.js';
import { cleanCustomer, cleanText, isMonths, newId, newSub } from './data.js';

const CSV_HEADER = ['Name', 'Phone', 'Area', 'Notes', 'Package', 'Price', 'Currency', 'Months', 'Expires', 'Balance USD'];
const MAX_ROWS = 5000;

const cell = (v) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return '"' + s.replace(/"/g, '""') + '"';
};
const uncell = (s) => s.replace(/^'(?=[=+\-@\t\r])/, '').trim();

export function toCsv(customers, balanceOf) {
  const rows = [CSV_HEADER];
  for (const c of customers) {
    const who = [c.name, c.phone ? '+' + c.phone : '', c.area, c.notes];
    const owed = amountText(balanceOf(c.id), 'USD');
    if (!c.subs.length) rows.push([...who, '', '', '', '', '', owed]);
    for (const s of c.subs) rows.push([...who, s.name, amountText(s.price, s.currency), s.currency, s.months, s.expires, owed]);
  }
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

export function parseCsv(text) {
  const src = text.replace(/^﻿/, '');
  const first = src.split(/\r?\n/, 1)[0];
  const sep = [',', ';', '\t'].reduce((a, b) => first.split(b).length > first.split(a).length ? b : a);
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === sep) { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim()));
}

const ALIASES = {
  name: ['name', 'customer', 'customer name', 'الاسم', 'اسم الزبون'],
  phone: ['phone', 'mobile', 'الهاتف', 'رقم الهاتف', 'الرقم'],
  area: ['area', 'village', 'المنطقة', 'البلدة'],
  notes: ['notes', 'ملاحظات'],
  plan: ['package', 'plan', 'الباقة'],
  price: ['price', 'price per month', 'السعر'],
  currency: ['currency', 'العملة'],
  months: ['months', 'duration', 'المدة', 'الأشهر'],
  expires: ['expires', 'expiry', 'expiry date', 'تاريخ الانتهاء']
};

// Excel rewrites dates as day/month/year, so that form is read too.
function readDate(s) {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})$/.exec(s);
  const iso = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s;
  return isISO(iso) ? iso : null;
}

// Works out what an import would do, without saving.
// `customers` holds full records to write: new ones, and existing ones that gain a subscription.
export function planImport(text, existing, packages) {
  const result = { customers: [], duplicates: 0, errors: [], rows: [] };
  const [header = [], ...table] = parseCsv(text);
  const head = header.map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(Object.entries(ALIASES).map(([k, names]) => [k, head.findIndex((h) => names.includes(h))]));
  if (col.name < 0) result.errors.push({ line: 1, field: 'header' });
  else if (table.length > MAX_ROWS) result.errors.push({ line: 1, field: 'tooMany' });
  if (result.errors.length) return result;

  const keyOf = (name, phone) => `${name}|${phone}`;
  const byKey = new Map(existing.filter((c) => c.phone).map((c) => [keyOf(c.name, c.phone), c]));
  const noPhone = existing.filter((c) => !c.phone); // without a phone, equal names may be two people
  const touched = new Map();

  table.forEach((r, i) => {
    const get = (k) => col[k] < 0 ? '' : uncell(r[col[k]] ?? '');
    const fail = (field) => { result.errors.push({ line: i + 2, field }); };
    const name = cleanText(get('name'), 60);
    if (!name) return fail('name');
    const phone = get('phone') ? cleanPhone(get('phone')) : '';
    if (phone === null) return fail('phone');

    const plan = cleanText(get('plan'), 60);
    let sub = null;
    if (plan || get('expires')) {
      if (!plan) return fail('package');
      const pkg = packages.find((p) => p.name.toLowerCase() === plan.toLowerCase());
      const currency = get('currency').toUpperCase() || (get('price') ? 'USD' : pkg?.currency ?? 'USD');
      if (!CURRENCIES.includes(currency)) return fail('currency');
      const price = get('price') ? parseAmount(get('price'), currency) : pkg?.currency === currency ? pkg.price : null;
      if (price === null) return fail('price');
      const months = get('months') ? Number(toLatinDigits(get('months'))) : pkg?.months ?? 1;
      if (!isMonths(months)) return fail('months');
      const expires = readDate(toLatinDigits(get('expires')));
      if (!expires) return fail('expires');
      sub = newSub({ packageId: pkg?.id, name: plan, price, currency, months }, expires);
    }

    const hasSub = (c) => !sub || c.subs.some((s) => s.name === sub.name && s.expires === sub.expires);
    const known = phone ? byKey.get(keyOf(name, phone)) : noPhone.find((c) => c.name === name && hasSub(c));
    if (known && hasSub(known)) { result.duplicates += 1; return; }
    if (known?.subs.length >= 50) return fail('tooMany');
    const base = known ?? { id: newId(), name, phone, area: get('area'), notes: get('notes'), subs: [] };
    const customer = cleanCustomer({ ...base, subs: sub ? [...base.subs, sub] : base.subs });
    if (phone) byKey.set(keyOf(name, phone), customer);
    touched.set(customer.id, customer);
    result.rows.push({ name, phone, sub });
  });
  result.customers = [...touched.values()];
  return result;
}
