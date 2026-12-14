import test from 'node:test';
import assert from 'node:assert/strict';
import { saleEntries } from '../js/data.js';
import { balance } from '../js/money.js';
import { balancesOf, monthReport } from '../js/report.js';

const sale = (pay, price = 2500, currency = 'USD') =>
  saleEntries({ customerId: 'a', price, currency, label: 'beIN', pay, rate: 89500, today: '2026-12-14' });

test('a sale records the charge and what was paid', () => {
  assert.equal(balance(sale({ kind: 'full', currency: 'USD' })), 0);
  assert.equal(sale({ kind: 'full', currency: 'LBP' })[1].amount, 2238000);
  assert.equal(balance(sale({ kind: 'full', currency: 'USD' }, 895000, 'LBP')), 0);
  assert.equal(balance(sale({ kind: 'part', currency: 'USD', amount: 1000 })), 1500);
  assert.equal(balance(sale({ kind: 'none', currency: 'USD' })), 2500);
  assert.deepEqual(sale({ kind: 'old', currency: 'USD' }), []);
  assert.deepEqual(sale({ kind: 'full', currency: 'USD' }, 0), []);
});

test('monthly report: collected, owed, due next month across the year end', () => {
  const ledger = [
    ...sale({ kind: 'part', currency: 'LBP', amount: 895000 }),
    { ...sale({ kind: 'full', currency: 'USD' })[1], date: '2026-11-30' },
    { ...sale({ kind: 'none', currency: 'USD' })[0], customerId: 'b' }
  ];
  const sub = (expires) => ({ expires, price: 1500, currency: 'USD', months: 1 });
  const customers = [{ id: 'a', subs: [sub('2027-01-31'), sub('2027-01-01')] }, { id: 'b', subs: [sub('2026-12-31')] }];
  const r = monthReport({ customers, ledger, balances: balancesOf(ledger), rate: 89500 }, '2026-12');
  assert.equal(r.collected, 1000);
  assert.deepEqual([r.usd, r.lbp], [0, 895000]);
  assert.equal(r.owed, 2500, 'the credit of customer a does not hide the debt of customer b');
  assert.deepEqual(r.due.map((d) => d.sub.expires), ['2027-01-01', '2027-01-31']);
  assert.equal(r.dueTotal, 3000);
});
