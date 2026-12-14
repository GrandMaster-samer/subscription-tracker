import test from 'node:test';
import assert from 'node:assert/strict';
import { amountText, balance, formatMoney, fromCents, isSettled, owes, parseAmount, priceFor, toCents } from '../js/money.js';
import { cleanPhone, formatPhone, waLink } from '../js/phone.js';

const e = (type, amount, currency = 'USD', rate = 89500) => ({ type, amount, currency, rate });

test('balance: unpaid, part paid, full, credit', () => {
  assert.equal(balance([]), 0);
  assert.equal(balance([e('charge', 2500)]), 2500);
  assert.equal(balance([e('charge', 2500), e('payment', 1000)]), 1500);
  assert.equal(balance([e('charge', 2500), e('payment', 2500)]), 0);
  assert.equal(balance([e('payment', 500)]), -500);
});

test('a pound payment keeps the rate of its own day', () => {
  assert.equal(balance([e('charge', 2000), e('payment', 895000, 'LBP', 89500)]), 1000);
  assert.equal(balance([e('charge', 2000), e('payment', 1000000, 'LBP', 100000)]), 1000);
});

test('paying the full amount in pounds always settles the debt', () => {
  for (let cents = 5; cents < 20000; cents += 7) {
    const left = cents - toCents(fromCents(cents, 'LBP', 89500), 'LBP', 89500);
    assert.ok(isSettled(left) && !owes(left), `${cents} leaves ${left}`);
  }
});

test('price for other durations', () => {
  assert.equal(priceFor({ price: 2500, months: 1 }, 3), 7500);
  assert.equal(priceFor({ price: 10000, months: 12 }, 1), 833);
});

test('amount text', () => {
  assert.equal(parseAmount('12.5', 'USD'), 1250);
  assert.equal(parseAmount('١٢٫٥', 'USD'), 1250);
  assert.equal(parseAmount('1,350,000', 'LBP'), 1350000);
  for (const bad of ['', '-5', '12,5', '1e5', '1.234', 'abc', 'NaN', '999999999']) assert.equal(parseAmount(bad, 'USD'), null, bad);
  assert.equal(parseAmount('10.5', 'LBP'), null);
  assert.equal(parseAmount(amountText(1999, 'USD'), 'USD'), 1999);
  assert.equal(formatMoney(2500, 'USD'), '$25');
  assert.equal(formatMoney(-1250, 'USD'), '-$12.50');
});

test('Lebanese phones are cleaned to one form', () => {
  for (const p of ['03 123456', '3123456', '+961 3 123 456', '0096103123456', '9613123456', '٠٣١٢٣٤٥٦']) assert.equal(cleanPhone(p), '9613123456', p);
  for (const p of ['71 123 456', '71-123-456', '+96171123456', '0096171123456', '961 71 123456', '\u202a+961 71 123 456\u202c']) assert.equal(cleanPhone(p), '96171123456', p);
  assert.equal(cleanPhone('+971 50 123 4567'), '971501234567');
  for (const p of ['', null, '123', '9.61E+09', '71 123 4567', '+961 12', 'abc', '71123456;x']) assert.equal(cleanPhone(p), null, String(p));
  assert.equal(formatPhone('9613123456'), '03 123 456');
  assert.equal(formatPhone('96171123456'), '71 123 456');
});

test('WhatsApp text is encoded', () => {
  assert.equal(waLink('9613123456', 'a&b #1\n'), 'https://wa.me/9613123456?text=a%26b%20%231%0A');
});
