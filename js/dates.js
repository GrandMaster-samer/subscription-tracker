// All dates are local yyyy-mm-dd strings, so time zones and clock changes never shift a day.
const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const todayISO = () => toISO(new Date());
export const dayOf = (iso) => Number(iso.slice(8));

export function isISO(s) {
  return typeof s === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(s) && toISO(parseISO(s)) === s;
}

export const daysBetween = (from, to) => Math.round((parseISO(to) - parseISO(from)) / 86400000);

export function addDays(iso, n) {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

// anchorDay is the day the customer really renews on: 31 Jan -> 28 Feb -> 31 Mar, not 28 Mar.
export function addMonths(iso, n, anchorDay = dayOf(iso)) {
  const d = parseISO(iso);
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return toISO(new Date(d.getFullYear(), d.getMonth() + n, Math.min(anchorDay, last)));
}

export const DUE_DAYS = 7;
export function statusOf(expires, today) {
  const n = daysBetween(today, expires);
  return n < 0 ? 'late' : n <= DUE_DAYS ? 'soon' : 'ok';
}

// Early renewal extends the current period; a late one starts today.
export function renewDates(sub, months, today) {
  const late = sub.expires < today;
  const anchorDay = late ? dayOf(today) : sub.anchorDay;
  return { expires: addMonths(late ? today : sub.expires, months, anchorDay), anchorDay };
}
