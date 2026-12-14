// The shape of the data: validation, backup files, sample data and the move from version 1.
import { isISO, dayOf, addDays } from './dates.js';
import { CURRENCIES, DEFAULT_RATE, convert, isAmount, isRate } from './money.js';
import { cleanPhone } from './phone.js';

export const MAX_MONTHS = 60;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const newId = () => crypto.randomUUID();

// Removes control and text-direction override characters, which can disguise what a name says.
export const cleanText = (v, max) => typeof v !== 'string' ? ''
  : v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max);

export class DataError extends Error {}
const check = (ok, what) => { if (!ok) throw new DataError(what); };
const isId = (v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isMonths = (v) => Number.isInteger(v) && v >= 1 && v <= MAX_MONTHS;

// Each clean* function returns a new object holding only known fields, or throws DataError.
export function cleanPackage(p) {
  check(isObject(p) && isId(p.id), 'package');
  const name = cleanText(p.name, 60);
  check(name && CURRENCIES.includes(p.currency) && isAmount(p.price, p.currency) && isMonths(p.months), 'package');
  return { id: p.id, name, price: p.price, currency: p.currency, months: p.months };
}

function cleanSub(s) {
  const base = cleanPackage(s);
  check(s.packageId === null || isId(s.packageId), 'subscription');
  check(isISO(s.expires) && Number.isInteger(s.anchorDay) && s.anchorDay >= 1 && s.anchorDay <= 31, 'subscription');
  return { ...base, packageId: s.packageId, expires: s.expires, anchorDay: s.anchorDay };
}

export function cleanCustomer(c) {
  check(isObject(c) && isId(c.id) && Array.isArray(c.subs) && c.subs.length <= 50, 'customer');
  const name = cleanText(c.name, 60);
  const phone = c.phone === '' ? '' : cleanPhone('+' + c.phone);
  check(name && phone !== null, 'customer');
  const out = { id: c.id, name, phone, area: cleanText(c.area, 60), notes: cleanText(c.notes, 500), subs: c.subs.map(cleanSub) };
  if (c.sample === true) out.sample = true;
  return out;
}

export function cleanEntry(e) {
  check(isObject(e) && isId(e.id) && isId(e.customerId) && ['charge', 'payment'].includes(e.type), 'payment');
  check(CURRENCIES.includes(e.currency) && isAmount(e.amount, e.currency) && isRate(e.rate) && isISO(e.date), 'payment');
  return { id: e.id, customerId: e.customerId, type: e.type, amount: e.amount, currency: e.currency, rate: e.rate, date: e.date, label: cleanText(e.label, 100) };
}

export const newSub = (p, expires) => ({
  id: newId(), packageId: p.packageId ?? null, name: p.name, price: p.price, currency: p.currency, months: p.months,
  expires, anchorDay: dayOf(expires)
});

// ---------- backup ----------
const BACKUP_APP = 'subscription-tracker';
const unique = (list, what) => check(new Set(list.map((x) => x.id)).size === list.length, what);

export const makeBackup = (data, now = new Date()) => JSON.stringify({
  app: BACKUP_APP, version: 2, savedAt: now.toISOString(), rate: data.rate,
  packages: data.packages, customers: data.customers, ledger: data.ledger
}, null, 1);

// Checks the whole file before returning anything, so a bad file never reaches the database.
export function readBackup(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new DataError('json'); }
  check(isObject(raw) && raw.app === BACKUP_APP && raw.version === 2, 'format');
  check(isRate(raw.rate), 'rate');
  for (const k of ['packages', 'customers', 'ledger']) check(Array.isArray(raw[k]), k);
  const data = {
    rate: raw.rate, packages: raw.packages.map(cleanPackage),
    customers: raw.customers.map(cleanCustomer), ledger: raw.ledger.map(cleanEntry)
  };
  unique(data.packages, 'package'); unique(data.customers, 'customer'); unique(data.ledger, 'payment');
  data.customers.forEach((c) => unique(c.subs, 'subscription'));
  const ids = new Set(data.customers.map((c) => c.id));
  check(data.ledger.every((e) => ids.has(e.customerId)), 'payment');
  return data;
}

// ---------- version 1 (localStorage) ----------
// Returns { customers, packages, skipped }. The old data itself is never changed.
export function migrateV1(raw) {
  const out = { customers: [], packages: [], skipped: 0 };
  if (!raw) return out;
  let rows;
  try { rows = JSON.parse(raw); } catch { rows = null; }
  if (!Array.isArray(rows)) return { ...out, skipped: 1 };
  for (const r of rows) {
    if (isObject(r) && /^s\d$/.test(r.id) && /^Sample Customer \d$/.test(r.name)) continue;
    try {
      check(isObject(r) && isISO(r.expires), 'row');
      const price = Math.round(Number(r.price) * 100);
      const name = cleanText(r.plan, 60) || 'اشتراك';
      const known = out.packages.find((p) => p.name === name && p.price === price);
      const pkg = known ?? cleanPackage({ id: newId(), name, price, currency: 'USD', months: 1 });
      out.customers.push(cleanCustomer({
        id: newId(), name: r.name, phone: '', area: '', notes: '', subs: [newSub({ ...pkg, packageId: pkg.id }, r.expires)]
      }));
      if (!known) out.packages.push(pkg);
    } catch { out.skipped += 1; }
  }
  return out;
}

// ---------- first run ----------
export const defaultPackages = () => [
  ['beIN Sports', 2500], ['IPTV', 1500], ['باقة الأفلام', 1200], ['ستلايت أساسي', 1000]
].map(([name, price]) => ({ id: newId(), name, price, currency: 'USD', months: 1 }));

export function sampleData(packages, today) {
  const customers = [];
  const ledger = [];
  // name, package index, days until expiry, cents already paid
  for (const [name, i, days, paid] of [
    ['زبون تجريبي 1', 0, -6, 0], ['زبون تجريبي 2', 1, 3, 1500], ['زبون تجريبي 3', 2, 24, 700],
    ['زبون تجريبي 4', 0, 58, 2500], ['زبون تجريبي 5', 3, 7, 1000]
  ]) {
    const p = packages[i];
    const c = { id: newId(), name, phone: '', area: '', notes: '', subs: [newSub({ ...p, packageId: p.id }, addDays(today, days))], sample: true };
    const entry = (type, amount) => ({ id: newId(), customerId: c.id, type, amount, currency: 'USD', rate: DEFAULT_RATE, date: today, label: p.name });
    customers.push(c);
    ledger.push(entry('charge', p.price));
    if (paid) ledger.push(entry('payment', paid));
  }
  return { customers, ledger };
}

// The ledger entries for one sale. `pay` is { kind: 'full' | 'part' | 'none' | 'old', currency, amount }.
// 'old' is a customer who paid before using the app, so nothing is recorded.
export function saleEntries({ customerId, price, currency, label, pay, rate, today }) {
  if (pay.kind === 'old') return [];
  const entry = (type, amount, cur) => ({ id: newId(), customerId, type, amount, currency: cur, rate, date: today, label });
  const list = [entry('charge', price, currency)];
  if (pay.kind === 'full') list.push(entry('payment', convert(price, currency, pay.currency, rate), pay.currency));
  if (pay.kind === 'part') list.push(entry('payment', pay.amount, pay.currency));
  return list.filter((e) => e.amount > 0);
}
