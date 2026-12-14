import test from 'node:test';
import assert from 'node:assert/strict';
import { DataError, cleanText, defaultPackages, makeBackup, migrateV1, readBackup, sampleData } from '../js/data.js';
import { parseCsv, planImport, toCsv } from '../js/csv.js';

const v1 = (rows) => migrateV1(JSON.stringify(rows));

test('migration keeps real customers and skips the old samples', () => {
  const out = v1([
    { id: 's0', name: 'Sample Customer 1', plan: 'Sports package', price: 25, expires: '2026-11-01' },
    { id: 'u1', name: 'علي', plan: 'Sports package', price: 12.5, expires: '2026-01-31' },
    { id: 'u2', name: 'علي', plan: 'Sports package', price: 12.5, expires: '2026-03-01' },
    { id: 'u3', name: '<b>x</b>', plan: '', price: 0, expires: '2026-03-01' }
  ]);
  assert.equal(out.customers.length, 3, 'equal names stay separate');
  assert.equal(out.skipped, 0);
  assert.equal(out.packages.length, 2);
  const { id, packageId, ...sub } = out.customers[0].subs[0];
  assert.deepEqual(sub, { name: 'Sports package', price: 1250, currency: 'USD', months: 1, expires: '2026-01-31', anchorDay: 31 });
  assert.ok(id);
  assert.equal(packageId, out.packages[0].id);
  assert.equal(out.customers[0].phone, '');
});

test('migration counts unreadable rows and never throws', () => {
  assert.deepEqual(migrateV1(null), { customers: [], packages: [], skipped: 0 });
  assert.equal(migrateV1('{broken').skipped, 1);
  const out = v1([null, 5, { name: 'a' }, { name: '', expires: '2026-01-01', price: 1 }, { name: 'a', expires: '2026-01-01', price: 'x' },
    { id: 'u', name: 'ok', plan: 'p', price: 1, expires: '2026-01-01' }]);
  assert.equal(out.customers.length, 1);
  assert.equal(out.skipped, 5);
  assert.equal(out.packages.length, 1);
});

const packages = defaultPackages();
const data = { rate: 89500, packages, ...sampleData(packages, '2026-12-14') };

test('a backup restores to the same data', () => {
  assert.deepEqual(readBackup(makeBackup(data)), data);
});

test('a damaged or hostile backup is refused as a whole', () => {
  assert.throws(() => readBackup('nope'), DataError);
  assert.throws(() => readBackup('null'), DataError);
  for (const change of [
    (d) => { d.app = 'x'; }, (d) => { d.version = 3; }, (d) => { d.rate = 0; }, (d) => { delete d.ledger; },
    (d) => { d.customers[0].subs[0].expires = '2026-02-31'; }, (d) => { d.customers[0].phone = 'javascript:1'; },
    (d) => { d.customers[1].id = d.customers[0].id; }, (d) => { d.ledger[0].customerId = 'ghost'; },
    (d) => { d.ledger[0].amount = -5; }, (d) => { d.ledger[0].amount = 1.5; }, (d) => { d.ledger[0].rate = '89500'; },
    (d) => { d.packages[0].currency = 'EUR'; }, (d) => { d.packages[0].id = '<img>'; }, (d) => { d.customers[0] = null; }
  ]) {
    const d = JSON.parse(makeBackup(data));
    change(d);
    assert.throws(() => readBackup(JSON.stringify(d)), DataError, change.toString());
  }
});

test('unknown fields are dropped and hidden characters removed', () => {
  const d = JSON.parse(makeBackup(data));
  d.customers[0].evil = 'x';
  assert.equal('evil' in readBackup(JSON.stringify(d)).customers[0], false);
  assert.equal(cleanText(' a\u202eb\u0000 ', 10), 'a b');
});

const customers = [
  { id: 'a', name: 'محمد "أبو علي"', phone: '9613123456', area: '=1+1', notes: 'سطر\nثانٍ, نعم', subs: [
    { id: 's1', packageId: null, name: 'beIN', price: 2500, currency: 'USD', months: 1, expires: '2026-12-31', anchorDay: 31 },
    { id: 's2', packageId: null, name: 'IPTV', price: 1350000, currency: 'LBP', months: 3, expires: '2027-01-05', anchorDay: 5 }] },
  { id: 'b', name: 'Sara', phone: '', area: '', notes: '', subs: [] }
];
const withoutIds = (list) => list.map((c) => ({ ...c, id: 0, subs: c.subs.map((s) => ({ ...s, id: 0 })) }));

test('CSV export and import give the same customers', () => {
  const csv = toCsv(customers, () => 0);
  assert.ok(csv.includes(`"'+9613123456"`) && csv.includes(`"'=1+1"`), 'formulas are neutralised');
  const plan = planImport(csv, [], []);
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(withoutIds(plan.customers), withoutIds(customers));
  const again = planImport(csv, customers, []);
  assert.equal(again.rows.length, 0);
  assert.equal(again.duplicates, 3);
});

test('CSV import reports bad rows and adds to a known customer', () => {
  const plan = planImport('الاسم;الهاتف;الباقة;السعر;تاريخ الانتهاء\nSara;03123456;IPTV;15;6/1/2027\n;1;;;\nAli;99;IPTV;15;2027-01-01\nAli;;IPTV;x;2027-01-01\nAli;;IPTV;1;13/13/2027',
    [{ ...customers[0], name: 'Sara' }], []);
  assert.equal(plan.customers.length, 1);
  assert.equal(plan.customers[0].id, 'a');
  assert.equal(plan.customers[0].subs.length, 3);
  assert.equal(plan.customers[0].subs[2].expires, '2027-01-06');
  assert.deepEqual(plan.errors, [{ line: 3, field: 'name' }, { line: 4, field: 'phone' }, { line: 5, field: 'price' }, { line: 6, field: 'expires' }]);
  assert.equal(planImport('a,b\n1,2', [], []).errors[0].field, 'header');
});

test('the old CSV export can be imported', () => {
  const plan = planImport('﻿"Name","Package","Price per month","Expires","Status"\r\n"Ali","Sports","25","2026-12-20","Due in 6 days"', [], []);
  assert.equal(plan.customers[0].subs[0].price, 2500);
  assert.deepEqual(parseCsv('a,"b ""c"""\n'), [['a', 'b "c"']]);
});
