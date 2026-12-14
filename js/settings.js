// Settings screen: language, exchange rate, packages, backup and CSV.
import { planImport, toCsv } from './csv.js';
import { DataError, MAX_FILE_BYTES, makeBackup, readBackup } from './data.js';
import { niceDate, setLang, getLang, monthsText, t } from './i18n.js';
import { daysBetween, todayISO } from './dates.js';
import { formatMoney, isRate, parseAmount } from './money.js';
import { formatPhone } from './phone.js';
import { isProtected, owed, protect, realCustomers, samples, save, state } from './store.js';
import { FieldError, bdi, button, chips, download, field, form, h, pickFile, sheet, textInput, toast } from './ui.js';
import { editPackage } from './forms.js';

const BACKUP_DAYS = 7;
const PREVIEW_ROWS = 50;

export const backupDue = () => realCustomers().length > 0 &&
  daysBetween(state.settings.lastBackup ?? state.settings.createdAt, todayISO()) >= BACKUP_DAYS;

export async function backupNow() {
  download(makeBackup({ ...state, rate: state.settings.rate }), `subscriptions-backup-${todayISO()}.json`, 'application/json');
  await save({ settings: { lastBackup: todayISO() } });
}

const readText = (file, use) => {
  if (file.size > MAX_FILE_BYTES) return toast(t('tooBig'));
  return file.text().then(use);
};

const restore = (file) => readText(file, (text) => {
  let data;
  try { data = readBackup(text); } catch (e) {
    if (!(e instanceof DataError)) throw e;
    return toast(t('badBackup'));
  }
  const dialog = sheet(t('restoreTitle'),
    h('p', {}, t('restoreSummary', { customers: data.customers.length, entries: data.ledger.length })),
    realCustomers().length > 0 && [
      h('p', { class: 'warn' }, t('restoreWarn', { n: realCustomers().length })),
      button(t('makeBackup'), backupNow, 'wide')
    ],
    form([], t('restoreNow'), async () => {
      const { rate, ...put } = data;
      await save({ clear: true, put, settings: { rate, moved: null } });
      protect();
      dialog.close();
      toast(t('restored'));
    }));
});

const importCsv = (file) => readText(file, (text) => {
  const plan = planImport(text, realCustomers(), state.packages);
  const list = (items, draw) => h('ul', { class: 'preview' }, items.slice(0, PREVIEW_ROWS).map((x) => h('li', {}, draw(x))),
    items.length > PREVIEW_ROWS && h('li', {}, t('more', { n: items.length - PREVIEW_ROWS })));
  const errorName = { name: 'name', phone: 'phone', package: 'package', currency: 'currency', price: 'price', months: 'months', expires: 'expires', header: 'header', tooMany: 'tooMany' };
  const dialog = sheet(t('importTitle'),
    h('p', { class: 'label' }, t('importReady', { n: plan.rows.length })),
    list(plan.rows, ({ name, phone, sub }) => [h('strong', {}, bdi(name)), ' ', bdi(formatPhone(phone)),
      sub && h('div', { class: 'muted' }, bdi(sub.name), ' · ', bdi(formatMoney(sub.price, sub.currency)), ' / ', monthsText(sub.months), ' · ', niceDate(sub.expires))]),
    plan.duplicates > 0 && h('p', {}, t('importDup', { n: plan.duplicates })),
    plan.errors.length > 0 && [h('p', { class: 'error' }, t('importBad', { n: plan.errors.length })),
      list(plan.errors, (e) => t('rowError', { line: e.line, field: t(errorName[e.field]) }))],
    plan.rows.length > 0 && form([], t('importNow', { n: plan.rows.length }), async () => {
      await save({ del: samples(), put: { customers: plan.customers } });
      protect();
      dialog.close();
      toast(t('imported', { n: plan.rows.length }));
    }));
});

export function settingsView() {
  const { settings, packages } = state;
  const rate = textInput(settings.rate.toLocaleString('en-US'), { inputmode: 'numeric', maxlength: 12, dir: 'ltr' });
  const storage = h('p', { class: 'hint' });
  isProtected().then((yes) => { storage.textContent = t(yes ? 'protectedYes' : 'protectedNo'); });
  const card = (title, ...content) => h('section', { class: 'card' }, title && h('h2', {}, title), ...content);

  return [
    card(null, chips(t('language'), [['ar', 'العربية'], ['en', 'English']], getLang(), async (lang) => {
      setLang(lang);
      await save({ settings: { lang } });
    }).el),
    card(t('packages'),
      h('ul', { class: 'lines' }, packages.map((p) => h('li', {},
        h('button', { type: 'button', class: 'line', onclick: () => editPackage(p) },
          h('strong', {}, bdi(p.name)), h('span', {}, bdi(formatMoney(p.price, p.currency)), ' / ', monthsText(p.months)))))),
      button(t('addPackage'), () => editPackage(), 'wide')),
    card(t('rate'), form([field(t('LBP'), rate), h('p', { class: 'hint' }, t('rateHint'))], t('save'), async () => {
      const value = parseAmount(rate.value, 'LBP');
      if (!isRate(value)) throw new FieldError('eRate', rate);
      await save({ settings: { rate: value } });
      toast(t('saved'));
    })),
    card(t('backup'),
      h('p', { class: 'hint' }, t('backupHint')),
      h('p', {}, t('lastBackup', { date: settings.lastBackup ? niceDate(settings.lastBackup) : t('never') })),
      button(t('makeBackup'), backupNow, 'primary wide'),
      button(t('restore'), () => pickFile('.json,application/json', restore), 'wide')),
    card(t('csv'),
      h('p', { class: 'hint' }, t('csvHint')),
      button(t('exportCsv'), () => download(toCsv(state.customers, owed), `subscriptions-${todayISO()}.csv`, 'text/csv;charset=utf-8'), 'wide'),
      button(t('importCsv'), () => pickFile('.csv,text/csv,text/plain', importCsv), 'wide')),
    card(t('storage'), storage)
  ];
}
