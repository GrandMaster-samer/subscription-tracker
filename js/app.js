import { addMonths, statusOf, todayISO } from './dates.js';
import { formatMoney, isSettled, owes, toLatinDigits } from './money.js';
import { formatPhone, waLink } from './phone.js';
import { monthReport } from './report.js';
import { getLang, monthName, monthsText, niceDate, reminder, setLang, statusText, t } from './i18n.js';
import { init, onChange, owed, samples, save, state } from './store.js';
import { bdi, button, h, icon, toast } from './ui.js';
import { addCustomerForm, deleteCustomer, deleteEntry, editCustomer, editSub, recordEntry, renew } from './forms.js';
import { backupDue, backupNow, settingsView } from './settings.js';

const $ = (id) => document.getElementById(id);
const byExpiry = (a, b) => a.sub.expires.localeCompare(b.sub.expires);
const allSubs = () => state.customers.flatMap((customer) => customer.subs.map((sub) => ({ customer, sub }))).sort(byExpiry);
const owingCustomers = () => state.customers.filter((c) => owes(owed(c.id))).sort((a, b) => owed(b.id) - owed(a.id));

// ---------- shared pieces ----------
function whatsapp(customer, sub) {
  if (!customer.phone) return button(t('addPhone'), () => editCustomer(customer));
  const text = reminder({ customer, sub, owedCents: owed(customer.id), today: todayISO() });
  return h('a', { class: 'btn whatsapp', href: waLink(customer.phone, text), target: '_blank', rel: 'noopener noreferrer' }, icon('whatsapp'), t('whatsapp'));
}

const nameLink = (customer) => h('a', { class: 'name', href: '#c/' + customer.id }, bdi(customer.name));
const badge = (sub) => h('span', { class: 'badge ' + statusOf(sub.expires, todayISO()) }, statusText(sub.expires, todayISO()));
const priceText = (sub) => [bdi(formatMoney(sub.price, sub.currency)), ' / ', monthsText(sub.months)];
const owesLine = (customer) => owes(owed(customer.id)) && h('div', { class: 'owes' }, t('owesAmount', { amount: formatMoney(owed(customer.id), 'USD') }));

const subCard = ({ customer, sub }) => h('li', { class: 'card item' },
  h('div', { class: 'item-head' }, nameLink(customer), badge(sub)),
  h('div', { class: 'muted' }, bdi(sub.name), ' · ', priceText(sub)),
  owesLine(customer),
  h('div', { class: 'actions' }, button(t('renew'), () => renew(customer, sub), 'primary'), whatsapp(customer, sub)));

const debtCard = (customer) => h('li', { class: 'card item' },
  h('div', { class: 'item-head' }, nameLink(customer), h('strong', { class: 'owes' }, bdi(formatMoney(owed(customer.id), 'USD')))),
  h('div', { class: 'actions' }, button(t('recordPayment'), () => recordEntry(customer, 'payment'), 'primary'), whatsapp(customer, null)));

const notice = (text, label, run, cls = '') => h('div', { class: 'notice ' + cls }, h('p', {}, text), button(label, run, 'small'));

// ---------- screens ----------
function todayView() {
  const today = todayISO();
  const { moved } = state.settings;
  const subs = allSubs();
  const groups = [
    ['late', subs.filter(({ sub }) => statusOf(sub.expires, today) === 'late'), subCard],
    ['soon', subs.filter(({ sub }) => statusOf(sub.expires, today) === 'soon'), subCard],
    ['owing', owingCustomers(), debtCard]
  ];
  return [
    moved && notice([moved.count && t('moved', moved), moved.skipped && t('movedSkipped', moved)].filter(Boolean).join(' '), t('gotIt'), () => save({ settings: { moved: null } })),
    backupDue() && notice(t('backupDue'), t('makeBackup'), backupNow, 'warn'),
    state.customers.some((c) => c.sample) && notice(t('sampleNote'), t('clearSamples'), () => save({ del: samples() })),
    h('div', { class: 'tiles' }, groups.map(([key, list]) => h('button', {
      type: 'button', class: 'tile ' + key, disabled: !list.length, onclick: () => $('s-' + key).scrollIntoView({ behavior: 'smooth' })
    }, h('strong', {}, list.length), h('span', {}, t(key))))),
    groups.every(([, list]) => !list.length) && h('p', { class: 'empty' }, state.customers.length ? t('allDone') : t('noCustomers')),
    groups.map(([key, list, card]) => list.length > 0 && h('section', { id: 's-' + key }, h('h2', {}, t(key)), h('ul', { class: 'list' }, list.map(card))))
  ];
}

// Arabic letters that people type in more than one way are matched as one.
const searchable = (s) => toLatinDigits(s).toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
let query = '', filter = 'all';

function customersView() {
  const today = todayISO();
  const list = h('ul', { class: 'list' });
  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': t('customers') });
  const matches = {
    all: () => true, owing: (c) => owes(owed(c.id)),
    ...Object.fromEntries(['late', 'soon', 'ok'].map((s) => [s, (c) => c.subs.some((sub) => statusOf(sub.expires, today) === s)]))
  };
  function draw() {
    filters.replaceChildren(...Object.keys(matches).map((key) => h('button', {
      type: 'button', class: 'pill', 'aria-pressed': String(filter === key), onclick: () => { filter = key; draw(); }
    }, `${t(key)} ${state.customers.filter(matches[key]).length}`)));
    const q = searchable(query.trim());
    const digits = q.replace(/[\s+-]/g, '').replace(/^(00961|961|0)/, '');
    const shown = state.customers.filter(matches[filter]).filter((c) => !q ||
      [c.name, c.area, ...c.subs.map((s) => s.name)].some((v) => searchable(v).includes(q)) || (/^\d{2,}$/.test(digits) && c.phone.includes(digits)))
      .sort((a, b) => a.name.localeCompare(b.name, getLang()));
    list.replaceChildren(...shown.map((c) => {
      const first = [...c.subs].sort((a, b) => a.expires.localeCompare(b.expires))[0];
      return h('li', { class: 'card item' }, h('div', { class: 'item-head' }, nameLink(c), first ? badge(first) : h('span', { class: 'badge' }, t('noSubs'))),
        h('div', { class: 'muted' }, [formatPhone(c.phone), c.area, ...c.subs.map((s) => s.name)].filter(Boolean).flatMap((v, i) => i ? [' · ', bdi(v)] : [bdi(v)])), owesLine(c));
    }));
    if (!shown.length) list.append(h('li', { class: 'empty' }, t(state.customers.length ? 'noMatch' : 'noCustomers')));
  }
  draw();
  return [
    h('input', { type: 'search', class: 'search', placeholder: t('search'), 'aria-label': t('search'), value: query, oninput: (e) => { query = e.target.value; draw(); } }),
    filters, list
  ];
}

function customerView(id) {
  const customer = state.customers.find((c) => c.id === id);
  if (!customer) return [h('p', { class: 'empty' }, t('notFound'))];
  const due = owed(id);
  const entries = state.ledger.filter((e) => e.customerId === id).sort((a, b) => b.date.localeCompare(a.date) || (a.type === 'payment' ? -1 : 1));
  const subs = [...customer.subs].sort((a, b) => a.expires.localeCompare(b.expires));
  return [
    h('section', { class: 'card balance' + (owes(due) ? ' owing' : '') },
      h('span', {}, t(isSettled(due) ? 'settled' : due > 0 ? 'owedNow' : 'credit')),
      !isSettled(due) && h('strong', {}, bdi(formatMoney(Math.abs(due), 'USD'))),
      h('div', { class: 'actions' }, button(t('recordPayment'), () => recordEntry(customer, 'payment'), 'primary'), whatsapp(customer, subs[0]))),
    h('section', { class: 'card' },
      h('p', {}, bdi(formatPhone(customer.phone)), customer.phone && customer.area && ' · ', bdi(customer.area)),
      customer.notes && h('p', { class: 'notes' }, bdi(customer.notes)),
      h('div', { class: 'actions' }, button(t('edit'), () => editCustomer(customer)), button(t('addDebt'), () => recordEntry(customer, 'charge')))),
    h('h2', {}, t('subs')),
    h('ul', { class: 'list' }, subs.map((sub) => h('li', { class: 'card item' },
      h('div', { class: 'item-head' }, h('strong', {}, bdi(sub.name)), badge(sub)),
      h('div', { class: 'muted' }, priceText(sub), ' · ', niceDate(sub.expires)),
      h('div', { class: 'actions' }, button(t('renew'), () => renew(customer, sub), 'primary'), button(t('edit'), () => editSub(customer, sub)))))),
    button(t('addSub'), () => editSub(customer), 'wide'),
    h('h2', {}, t('history')),
    entries.length ? h('ul', { class: 'lines card' }, entries.map((e) => h('li', { class: 'entry' },
      h('div', {}, h('strong', {}, t(e.type)), e.label && [' · ', bdi(e.label)],
        h('div', { class: 'muted' }, niceDate(e.date), e.currency === 'LBP' && [' · ', bdi('$1 = ' + formatMoney(e.rate, 'LBP'))])),
      h('span', { class: 'amount ' + e.type }, bdi(formatMoney(e.amount, e.currency))),
      h('button', { type: 'button', class: 'round', 'aria-label': `${t('remove')} ${niceDate(e.date)}`, onclick: () => deleteEntry(e) }, icon('close'))))) : h('p', { class: 'empty' }, t('noHistory')),
    button(t('deleteCustomer'), async () => { if (await deleteCustomer(customer)) location.replace('#customers'); }, 'danger wide')
  ];
}

let month = null;
function reportsView() {
  month ??= todayISO().slice(0, 7);
  const report = monthReport({ ...state, rate: state.settings.rate }, month);
  const step = (n) => () => { month = addMonths(month + '-01', n).slice(0, 7); render(); };
  return [
    h('div', { class: 'month-nav' },
      h('button', { type: 'button', class: 'round', 'aria-label': t('prevMonth'), onclick: step(-1) }, icon('prev')),
      h('strong', { 'aria-live': 'polite' }, monthName(month)),
      h('button', { type: 'button', class: 'round', 'aria-label': t('nextMonth'), onclick: step(1) }, icon('next'))),
    h('section', { class: 'card figure dark' }, h('span', {}, t('collected')), h('strong', {}, bdi(formatMoney(report.collected, 'USD'))),
      h('small', {}, t('received', { usd: formatMoney(report.usd, 'USD'), lbp: formatMoney(report.lbp, 'LBP') }))),
    h('section', { class: 'card figure' }, h('span', {}, t('stillOwed')), h('strong', { class: 'owes' }, bdi(formatMoney(report.owed, 'USD')))),
    h('section', { class: 'card figure' }, h('span', {}, t('dueNext')), report.due.length
      ? h('strong', {}, t('dueCount', { n: report.due.length, amount: formatMoney(report.dueTotal, 'USD') })) : h('p', { class: 'muted' }, t('noneDue'))),
    h('ul', { class: 'list' }, report.due.map(subCard))
  ];
}

// ---------- routing ----------
const TABS = { today: todayView, customers: customersView, add: null, reports: reportsView, settings: settingsView };
const route = () => { const [name, id] = (location.hash.slice(1) || 'today').split('/'); return { name, id }; };

function render() {
  const { name, id } = route();
  const customer = name === 'c' && state.customers.find((c) => c.id === id);
  const title = customer ? customer.name : name === 'today' ? t('needsAction') : name === 'add' ? t('addCustomer') : Object.hasOwn(TABS, name) ? t(name) : t('customers');
  document.title = `${title} · ${t('app')}`;
  $('title').textContent = title;
  $('nav').setAttribute('aria-label', t('nav'));
  $('nav').replaceChildren(...Object.keys(TABS).map((tab) => h('a', {
    href: '#' + tab, class: tab === 'add' ? 'add' : null, 'aria-current': tab === name ? 'page' : null
  }, icon(tab), h('span', {}, t(tab)))));
  const view = $('view');
  if (name === 'add') {
    const add = addCustomerForm((newCustomer) => location.replace('#c/' + newCustomer));
    view.replaceChildren(h('section', { class: 'card' }, add.el));
    add.focus();
    return;
  }
  const content = name === 'c' ? customerView(id) : Object.hasOwn(TABS, name) ? TABS[name]() : [h('p', { class: 'empty' }, t('notFound'))];
  view.replaceChildren(...content.flat(Infinity).filter(Boolean));
}

// Redrawing keeps the place on the page, and never wipes a half-filled form.
function refresh() {
  if (route().name === 'add') return;
  const y = scrollY;
  render();
  scrollTo(0, y);
}

const onError = () => toast(t('error')); // the details stay in the browser console only
addEventListener('error', onError);
addEventListener('unhandledrejection', onError);

try {
  await init();
  setLang(state.settings.lang);
  onChange(refresh);
  addEventListener('hashchange', () => {
    document.querySelectorAll('dialog').forEach((d) => d.close());
    render();
    scrollTo(0, 0);
    if (route().name !== 'add') $('title').focus({ preventScroll: true });
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); // the day may have changed
  render();
} catch (e) {
  console.error(e);
  $('view').replaceChildren(h('p', { class: 'empty' }, t('fatal')));
}
navigator.serviceWorker?.register('sw.js').catch(console.error);
