// Amounts are integers: US cents for USD, whole pounds for LBP. Balances are in US cents.
export const CURRENCIES = ['USD', 'LBP'];
export const DEFAULT_RATE = 89500;
const MAX_AMOUNT = { USD: 10_000_000, LBP: 10_000_000_000 };
export const isRate = (r) => Number.isInteger(r) && r >= 1000 && r <= 100_000_000;
export const isAmount = (a, currency) => Number.isInteger(a) && a >= 0 && a <= MAX_AMOUNT[currency];

export const toLatinDigits = (s) => String(s)
  .replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660)
  .replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x6f0);

// Returns an integer amount, or null when the text is not a clear amount.
export function parseAmount(text, currency) {
  let s = toLatinDigits(text).trim().replace(/٫/g, '.').replace(/٬/g, ',');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  if (!(currency === 'USD' ? /^\d+(\.\d{1,2})?$/ : /^\d+(\.0+)?$/).test(s)) return null;
  const n = currency === 'USD' ? Math.round(Number(s) * 100) : Number(s);
  return isAmount(n, currency) ? n : null;
}

// Text for an input box; parseAmount reads it back to the same amount.
export const amountText = (a, currency) => currency === 'LBP' ? String(a) : String(a / 100);

export function formatMoney(a, currency) {
  const sign = a < 0 ? '-' : '';
  const n = Math.abs(a);
  if (currency === 'LBP') return `${sign}${n.toLocaleString('en-US')} ل.ل`;
  return `${sign}$${(n / 100).toLocaleString('en-US', { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export const toCents = (a, currency, rate) => currency === 'USD' ? a : Math.round(a * 100 / rate);

// Pounds are rounded up to the next 1,000, so a full payment never leaves a few cents owing.
export const fromCents = (cents, currency, rate) =>
  currency === 'USD' ? cents : Math.ceil(cents * rate / 100 / 1000) * 1000;

export const priceFor = (sub, months) => Math.round(sub.price * months / sub.months);

// What the customer owes in US cents; negative means credit. Each entry keeps its own day's rate.
export const balance = (entries) => entries.reduce((sum, e) =>
  sum + (e.type === 'charge' ? 1 : -1) * toCents(e.amount, e.currency, e.rate), 0);

// Pound rounding can leave a cent or two either way; that is settled, not a debt.
export const isSettled = (cents) => Math.abs(cents) < 5;
export const owes = (cents) => cents > 0 && !isSettled(cents);
export const convert = (a, from, to, rate) => from === to ? a : fromCents(toCents(a, from, rate), to, rate);
