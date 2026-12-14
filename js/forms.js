// Everything that changes customers, subscriptions, payments and packages.
import { addMonths, dayOf, isISO, renewDates, todayISO } from './dates.js';
import { cleanText, isMonths, newId, newSub, saleEntries } from './data.js';
import { CURRENCIES, amountText, convert, formatMoney, owes, parseAmount, priceFor } from './money.js';
import { cleanPhone, formatPhone } from './phone.js';
import { monthsText, niceDate, t } from './i18n.js';
import { deleteCustomers, owed, protect, samples, save, state } from './store.js';
import { FieldError, bdi, button, chips, field, form, h, sheet, textInput, toast } from './ui.js';

const RENEW_MONTHS = [1, 3, 6, 12];
const currencyOptions = () => CURRENCIES.map((c) => [c, t(c)]);
const options = (pairs) => pairs.map(([v, label]) => h('option', { value: v }, label));
const moneyInput = (value = '') => textInput(value, { inputmode: 'decimal', maxlength: 16, dir: 'ltr' });

// ---------- shared field groups ----------
function paymentFields(kinds, onchange) {
  const amount = moneyInput();
  const amountField = field(t('paidAmount'), amount);
  const hint = h('p', { class: 'hint' }, t('oldHint'));
  const kind = chips(t('howPaid'), kinds.map((k) => [k, t(k)]), 'full', update);
  const currency = chips(t('payCurrency'), currencyOptions(), 'USD', onchange);
  function update() {
    amountField.hidden = kind.value !== 'part';
    currency.el.hidden = !['full', 'part'].includes(kind.value);
    hint.hidden = kind.value !== 'old';
    if (kind.value === 'part') amount.focus();
  }
  update();
  return {
    el: [kind.el, currency.el, amountField, hint],
    get currency() { return currency.value; },
    read() {
      const pay = { kind: kind.value, currency: currency.value };
      if (pay.kind === 'part') {
        pay.amount = parseAmount(amount.value, pay.currency);
        if (!pay.amount) throw new FieldError('eAmount', amount);
      }
      return pay;
    }
  };
}

// With `sub` it edits that subscription; without, it starts from a saved package and fills in the rest.
function subFields(sub) {
  const today = todayISO();
  let pkg = state.packages[0];
  let priceEdited = !!sub, dateEdited = !!sub;
  const price = moneyInput(sub ? amountText(sub.price, sub.currency) : '');
  price.addEventListener('input', () => { priceEdited = true; });
  const currency = h('select', { value: sub?.currency }, options(currencyOptions()));
  const durations = [...new Set([1, 2, 3, 6, 12, sub?.months, ...state.packages.map((p) => p.months)])].filter(Boolean).sort((a, b) => a - b);
  const months = h('select', { value: sub?.months, onchange: fill }, options(durations.map((n) => [n, monthsText(n)])));
  const expires = h('input', { type: 'date', value: sub?.expires, onchange: () => { dateEdited = true; } });
  function fill() {
    if (!priceEdited && pkg) { currency.value = pkg.currency; price.value = amountText(priceFor(pkg, Number(months.value)), pkg.currency); }
    if (!dateEdited) expires.value = addMonths(today, Number(months.value));
  }
  function pick(id) {
    pkg = state.packages.find((p) => p.id === id);
    priceEdited = false;
    months.value = pkg.months;
    fill();
  }
  if (!sub && pkg) pick(pkg.id);
  return {
    el: [
      !sub && (pkg ? chips(t('package'), state.packages.map((p) => [p.id, p.name]), pkg.id, pick).el : h('p', { class: 'error' }, t('ePackage'))),
      h('div', { class: 'row' }, field(t('price'), price), field(t('currency'), currency)),
      h('div', { class: 'row' }, field(t('months'), months), field(t('expires'), expires))
    ],
    read() {
      if (!sub && !pkg) throw new FieldError('ePackage');
      const amount = parseAmount(price.value, currency.value);
      if (amount === null) throw new FieldError('ePrice', price);
      if (!isISO(expires.value)) throw new FieldError('eDate', expires);
      const plan = { price: amount, currency: currency.value, months: Number(months.value) };
      if (!sub) return newSub({ ...plan, name: pkg.name, packageId: pkg.id }, expires.value);
      return { ...sub, ...plan, expires: expires.value, anchorDay: expires.value === sub.expires ? sub.anchorDay : dayOf(expires.value) };
    }
  };
}

function contactFields(customer) {
  const name = textInput(customer?.name, { maxlength: 60 });
  const phone = h('input', { type: 'tel', autocomplete: 'off', maxlength: 25, dir: 'ltr', placeholder: '71 123 456', value: formatPhone(customer?.phone) });
  const area = textInput(customer?.area, { maxlength: 60 });
  const notes = h('textarea', { maxlength: 500, rows: 2, value: customer?.notes });
  return {
    main: [field(t('name'), name), field(t('phone'), phone)],
    extra: [field(t('area'), area), field(t('notes'), notes)],
    name,
    read() {
      const out = { name: cleanText(name.value, 60), area: area.value, notes: notes.value };
      if (!out.name) throw new FieldError('eName', name);
      // Only customers brought in without a phone may stay without one.
      out.phone = !phone.value.trim() && customer?.phone === '' ? '' : cleanPhone(phone.value);
      if (out.phone === null) throw new FieldError('ePhone', phone);
      return out;
    }
  };
}

const sale = (customerId, sub, price, pay) => saleEntries({
  customerId, price, currency: sub.currency, label: sub.name, pay, rate: state.settings.rate, today: todayISO()
});

// ---------- customers ----------
export function addCustomerForm(done) {
  const contact = contactFields();
  const plan = subFields();
  const payment = paymentFields(['full', 'part', 'none', 'old']);
  const el = form([
    ...contact.main, ...plan.el, ...payment.el,
    h('details', {}, h('summary', {}, t('optional')), ...contact.extra)
  ], t('save'), async () => {
    const id = newId();
    const details = contact.read();
    const sub = plan.read();
    const ledger = sale(id, sub, sub.price, payment.read());
    await save({ del: samples(), put: { customers: [{ id, ...details, subs: [sub] }], ledger } });
    protect();
    toast(t('saved'));
    done(id);
  });
  return { el, focus: () => contact.name.focus() };
}

export function editCustomer(customer) {
  const contact = contactFields(customer);
  const dialog = sheet(t('editCustomer'), form([...contact.main, ...contact.extra], t('save'), async () => {
    const { sample, ...real } = customer; // an edited sample is a real customer now, so clearing samples keeps it
    await save({ put: { customers: [{ ...real, ...contact.read() }] } });
    dialog.close();
    toast(t('saved'));
  }));
}

export async function deleteCustomer(customer) {
  if (!confirm(t('confirmDelete', { name: customer.name }))) return false;
  await save({ del: deleteCustomers([customer.id]) });
  toast(t('deleted'));
  return true;
}

// ---------- subscriptions ----------
export function editSub(customer, sub) {
  const plan = subFields(sub);
  const payment = sub ? null : paymentFields(['full', 'part', 'none', 'old']);
  const dialog = sheet(sub ? `${t('editSub')}: ${sub.name}` : t('addSub'), form([...plan.el, payment?.el], t('save'), async () => {
    const next = plan.read();
    const ledger = sub ? [] : sale(customer.id, next, next.price, payment.read());
    const subs = sub ? customer.subs.map((s) => s.id === sub.id ? next : s) : [...customer.subs, next];
    await save({ put: { customers: [{ ...customer, subs }], ledger } });
    dialog.close();
    toast(t('saved'));
  }), sub && button(t('stopSub'), async () => {
    if (!confirm(t('confirmStop', { name: sub.name }))) return;
    await save({ put: { customers: [{ ...customer, subs: customer.subs.filter((s) => s.id !== sub.id) }] } });
    dialog.close();
    toast(t('saved'));
  }, 'danger wide'));
}

export function renew(customer, sub) {
  const today = todayISO();
  const payment = paymentFields(['full', 'part', 'none'], () => drawMonths());
  const error = h('p', { class: 'error', role: 'alert' });
  let busy = false; // a double tap must not renew twice
  const renewFor = async (months) => {
    if (busy) return;
    error.textContent = '';
    let pay;
    try { pay = payment.read(); } catch (e) { error.textContent = t(e.message); e.input?.focus(); return; }
    busy = true;
    const next = { ...sub, ...renewDates(sub, months, today) };
    const ledger = sale(customer.id, sub, priceFor(sub, months), pay);
    try {
      await save({ put: { customers: [{ ...customer, subs: customer.subs.map((s) => s.id === sub.id ? next : s) }], ledger } });
    } finally { busy = false; }
    dialog.close();
    toast(t('renewed', { date: niceDate(next.expires) }), {
      label: t('undo'),
      run: async () => {
        await save({ put: { customers: [customer] }, del: { ledger: ledger.map((e) => e.id) } });
        toast(t('undone'));
      }
    });
  };
  // Shows the price in the currency the customer is paying with, so the amount to collect is on the button.
  const months = h('div', { class: 'months' });
  const drawMonths = () => months.replaceChildren(...RENEW_MONTHS.map((n) => h('button', { type: 'button', class: 'month', onclick: () => renewFor(n) },
    h('strong', {}, monthsText(n)), bdi(formatMoney(convert(priceFor(sub, n), sub.currency, payment.currency, state.settings.rate), payment.currency)),
    h('small', {}, t('until', { date: niceDate(renewDates(sub, n, today).expires) })))));
  drawMonths();
  const dialog = sheet(t('renewTitle', { name: customer.name }),
    h('p', { class: 'muted' }, bdi(sub.name)), payment.el, error,
    h('p', { class: 'label' }, t('pickMonths')),
    months);
}

// ---------- payments and debts ----------
export function recordEntry(customer, type) {
  const today = todayISO();
  const due = owed(customer.id);
  const dueText = (cur) => type === 'payment' && owes(due) ? amountText(convert(due, 'USD', cur, state.settings.rate), cur) : '';
  const amount = moneyInput(dueText('USD'));
  // A typed number never carries over to the other currency: 5 dollars must not become 5 pounds.
  const currency = chips(t('currency'), currencyOptions(), 'USD', (cur) => { amount.value = dueText(cur); });
  const date = h('input', { type: 'date', value: today, max: today });
  const dialog = sheet(`${t(type === 'payment' ? 'recordPayment' : 'addDebt')}: ${customer.name}`,
    type === 'payment' && owes(due) && h('p', { class: 'muted' }, t('owedNow'), ' ', bdi(formatMoney(due, 'USD'))),
    form([currency.el, field(t('amount'), amount), field(t('date'), date)], t('save'), async () => {
      const value = parseAmount(amount.value, currency.value);
      if (!value) throw new FieldError('eAmount', amount);
      if (!isISO(date.value)) throw new FieldError('eDate', date);
      if (date.value > today) throw new FieldError('eFuture', date);
      await save({ put: { ledger: [{ id: newId(), customerId: customer.id, type, amount: value, currency: currency.value, rate: state.settings.rate, date: date.value, label: '' }] } });
      dialog.close();
      toast(t('saved'));
    }));
}

export async function deleteEntry(entry) {
  if (!confirm(t('confirmEntry'))) return;
  await save({ del: { ledger: [entry.id] } });
  toast(t('deleted'));
}

// ---------- packages ----------
export function editPackage(pkg) {
  const name = textInput(pkg?.name, { maxlength: 60 });
  const price = moneyInput(pkg ? amountText(pkg.price, pkg.currency) : '');
  const currency = h('select', { value: pkg?.currency }, options(currencyOptions()));
  const months = textInput(pkg?.months ?? 1, { inputmode: 'numeric', maxlength: 2, dir: 'ltr' });
  const dialog = sheet(t(pkg ? 'editPackage' : 'addPackage'), form([
    field(t('name'), name),
    h('div', { class: 'row' }, field(t('price'), price), field(t('currency'), currency)),
    field(`${t('months')} (${monthsText(1)})`, months)
  ], t('save'), async () => {
    const next = { id: pkg?.id ?? newId(), name: cleanText(name.value, 60), price: parseAmount(price.value, currency.value), currency: currency.value, months: parseAmount(months.value, 'LBP') };
    if (!next.name) throw new FieldError('eName', name);
    if (next.price === null) throw new FieldError('ePrice', price);
    if (!isMonths(next.months)) throw new FieldError('eMonths', months);
    // Subscriptions still on the old package price follow the new one; custom prices stay.
    let updated = 0;
    const customers = !pkg ? [] : state.customers.flatMap((c) => {
      const subs = c.subs.map((s) => {
        if (s.packageId !== pkg.id || s.currency !== pkg.currency || s.price !== priceFor(pkg, s.months)) return s;
        const changed = { ...s, name: next.name, currency: next.currency, price: priceFor(next, s.months) };
        if (changed.price !== s.price || changed.currency !== s.currency) updated += 1;
        return changed;
      });
      return subs.some((s, i) => s !== c.subs[i]) ? [{ ...c, subs }] : [];
    });
    await save({ put: { packages: [next], customers } });
    dialog.close();
    toast(updated ? t('packageUpdated', { n: updated }) : t('saved'));
  }), pkg && button(t('remove'), async () => {
    if (!confirm(t('confirmPackage', { name: pkg.name }))) return;
    await save({ del: { packages: [pkg.id] } });
    dialog.close();
    toast(t('deleted'));
  }, 'danger wide'));
}
