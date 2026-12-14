import { toLatinDigits } from './money.js';

// Returns international digits for wa.me (e.g. 96171123456), or null. Defaults to Lebanon (+961).
export function cleanPhone(raw) {
  const s = toLatinDigits(raw ?? '').replace(/[\s().\-/\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  if (!/^\+?\d+$/.test(s)) return null;
  let digits = s.replace('+', '');
  let international = s[0] === '+';
  if (digits.startsWith('00')) { digits = digits.slice(2); international = true; }
  if (digits.startsWith('961') && digits.length >= 10) digits = digits.slice(3);
  else if (international) return /^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith('961') ? digits : null;
  digits = digits.replace(/^0/, '');
  // Lebanon: 7 digits (03, 01, 09...) or 8 digits starting with 7 or 8 (70, 71, 76, 78, 79, 81).
  return /^([1-9]\d{6}|[78]\d{7})$/.test(digits) ? '961' + digits : null;
}

export function formatPhone(p) {
  if (!p) return '';
  if (!p.startsWith('961')) return '+' + p;
  const n = p.slice(3);
  return n.length === 7 ? `0${n[0]} ${n.slice(1, 4)} ${n.slice(4)}` : `${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}`;
}

export const waLink = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
