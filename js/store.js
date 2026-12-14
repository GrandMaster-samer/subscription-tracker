// IndexedDB storage. Every change is one transaction (all of it or none), then the state is read again.
import { cleanCustomer, cleanEntry, cleanPackage, defaultPackages, migrateV1, sampleData } from './data.js';
import { todayISO } from './dates.js';
import { DEFAULT_RATE } from './money.js';
import { balancesOf } from './report.js';

const DB_NAME = 'subscription-tracker-v2'; // every app on this github.io address shares the database list
const OLD_KEY = 'subscription-tracker-v1';
const CLEAN = { packages: cleanPackage, customers: cleanCustomer, ledger: cleanEntry };
const STORES = Object.keys(CLEAN);

export const state = { packages: [], customers: [], ledger: [], balances: new Map(), settings: {} };
export const owed = (customerId) => state.balances.get(customerId) ?? 0;

const changed = new EventTarget();
export const onChange = (fn) => changed.addEventListener('change', fn);
const channel = new BroadcastChannel(DB_NAME);

let db;
const request = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

function transaction(mode, work) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...STORES, 'settings'], mode);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
    try { work((name) => tx.objectStore(name)); } catch (e) { tx.abort(); reject(e); }
  });
}

// The check and the write share one transaction, so the old data can only be moved once.
// The old localStorage copy is never changed: it is the way back to version 1.
const firstRun = () => transaction('readwrite', (store) => {
  const existing = store('settings').get('app');
  existing.onsuccess = () => {
    if (existing.result) return;
    const { customers, packages, skipped } = migrateV1(localStorage.getItem(OLD_KEY));
    const data = { packages: packages.length ? packages : defaultPackages(), customers, ledger: [] };
    if (!customers.length) Object.assign(data, sampleData(data.packages, todayISO()));
    for (const name of STORES) data[name].forEach((x) => store(name).put(x));
    store('settings').put({
      id: 'app', lang: 'ar', rate: DEFAULT_RATE, createdAt: todayISO(), lastBackup: null,
      moved: customers.length || skipped ? { count: customers.length, skipped } : null
    });
  };
});

async function load() {
  const tx = db.transaction([...STORES, 'settings']);
  const [packages, customers, ledger, settings] = await Promise.all([
    ...STORES.map((name) => request(tx.objectStore(name).getAll())), request(tx.objectStore('settings').get('app'))
  ]);
  packages.sort((a, b) => a.name.localeCompare(b.name));
  Object.assign(state, { packages, customers, ledger, settings, balances: balancesOf(ledger) });
}

export async function init() {
  const open = indexedDB.open(DB_NAME, 1);
  open.onupgradeneeded = () => [...STORES, 'settings'].forEach((name) => open.result.createObjectStore(name, { keyPath: 'id' }));
  db = await request(open);
  db.onversionchange = () => db.close();
  await firstRun();
  await load();
  channel.onmessage = async () => { await load(); changed.dispatchEvent(new Event('change')); };
}

export async function save({ put = {}, del = {}, clear = false, settings }) {
  // Last gate: nothing reaches the database without passing validation.
  const clean = Object.entries(put).map(([name, list]) => [name, list.map(CLEAN[name])]);
  await transaction('readwrite', (store) => {
    if (clear) STORES.forEach((name) => store(name).clear());
    for (const [name, ids] of Object.entries(del)) ids.forEach((id) => store(name).delete(id));
    for (const [name, list] of clean) list.forEach((x) => store(name).put(x));
    if (settings) store('settings').put({ ...state.settings, ...settings });
  });
  await load();
  channel.postMessage('changed');
  changed.dispatchEvent(new Event('change'));
}

const entriesOf = (ids) => state.ledger.filter((e) => ids.has(e.customerId)).map((e) => e.id);
export const deleteCustomers = (ids) => ({ customers: ids, ledger: entriesOf(new Set(ids)) });
export const samples = () => deleteCustomers(state.customers.filter((c) => c.sample).map((c) => c.id));
export const realCustomers = () => state.customers.filter((c) => !c.sample);

// Asks the browser not to clear the data when the phone runs low on space.
export const protect = () => navigator.storage?.persist?.().catch(() => false);
export const isProtected = async () => (await navigator.storage?.persisted?.()) ?? false;
