import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, daysBetween, isISO, renewDates, statusOf } from '../js/dates.js';

test('month ends clamp to the last day, then return to the anchor day', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-02-28', 1, 31), '2026-03-31');
  assert.equal(addMonths('2026-11-30', 3), '2027-02-28');
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
});

test('monthly renewals on the 31st do not drift', () => {
  let sub = { expires: '2026-01-31', anchorDay: 31 };
  const seen = [];
  for (let i = 0; i < 4; i++) { sub = renewDates(sub, 1, '2026-01-01'); seen.push(sub.expires); }
  assert.deepEqual(seen, ['2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
});

test('early renewal extends, late renewal starts today', () => {
  const sub = { expires: '2026-06-20', anchorDay: 20 };
  assert.deepEqual(renewDates(sub, 3, '2026-06-10'), { expires: '2026-09-20', anchorDay: 20 });
  assert.deepEqual(renewDates(sub, 1, '2026-06-20'), { expires: '2026-07-20', anchorDay: 20 });
  assert.deepEqual(renewDates(sub, 12, '2026-07-05'), { expires: '2027-07-05', anchorDay: 5 });
});

test('status boundaries', () => {
  const today = '2026-12-28';
  assert.equal(statusOf('2026-12-27', today), 'late');
  assert.equal(statusOf('2026-12-28', today), 'soon');
  assert.equal(statusOf('2027-01-04', today), 'soon');
  assert.equal(statusOf('2027-01-05', today), 'ok');
});

test('day counts survive clock changes and bad dates are refused', () => {
  assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  for (const bad of ['2026-02-30', '2026-13-01', '26-01-01', '', null, 5, '0000-00-00']) assert.equal(isISO(bad), false);
});
