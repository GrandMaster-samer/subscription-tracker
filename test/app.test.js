import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { TEXT, reminder } from '../js/i18n.js';

const modules = readdirSync(new URL('../js/', import.meta.url));
const source = modules.map((f) => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).join('\n');

test('every text exists in Arabic and English with the same placeholders', () => {
  const vars = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, pair] of Object.entries(TEXT)) {
    assert.equal(pair.length, 2, key);
    assert.deepEqual(vars(pair[0]), vars(pair[1]), key);
  }
  for (const [, key] of source.matchAll(/(?:\bt|FieldError)\('(\w+)'/g)) assert.ok(key in TEXT, key);
});

test('no code builds HTML from text', () => {
  assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/);
});

test('WhatsApp reminder text', () => {
  const customer = { name: 'علي' };
  const sub = { name: 'beIN Sports', price: 2500, currency: 'USD', expires: '2026-12-17' };
  assert.equal(reminder({ customer, sub, owedCents: 1000, today: '2026-12-14' }),
    'مرحباً علي،\nنذكّركم بأن اشتراك beIN Sports ينتهي بتاريخ 17 كانون الأول 2026.\nقيمة التجديد: $25\nالرصيد المستحق: $10\nشكراً لكم.');
  assert.match(reminder({ customer, sub, owedCents: 0, today: '2026-12-18' }), /انتهى بتاريخ/);
  assert.doesNotMatch(reminder({ customer, sub, owedCents: 2, today: '2026-12-18' }), /المستحق/);
});

test('the offline file list is complete and its version matches the files', () => {
  const read = (f) => readFileSync(new URL('../' + (f === './' ? 'index.html' : f), import.meta.url));
  const sw = read('sw.js').toString();
  const files = [...sw.slice(sw.indexOf('FILES = ['), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map((m) => m[1]);
  for (const f of modules) assert.ok(files.includes('js/' + f), `${f} is missing from FILES in sw.js`);
  const hash = createHash('sha256');
  for (const f of files) hash.update(f.endsWith('.png') ? read(f) : read(f).toString().replace(/\r\n/g, '\n'));
  const version = hash.digest('hex').slice(0, 12);
  assert.ok(sw.includes(`VERSION = '${version}'`), `set VERSION in sw.js to '${version}'`);
});
