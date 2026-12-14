import { addMonths } from './dates.js';
import { balance, owes, toCents } from './money.js';

export function balancesOf(ledger) {
  const byCustomer = new Map();
  for (const e of ledger) byCustomer.has(e.customerId) ? byCustomer.get(e.customerId).push(e) : byCustomer.set(e.customerId, [e]);
  return new Map([...byCustomer].map(([id, entries]) => [id, balance(entries)]));
}

// month is yyyy-mm. `owed` is what is owed now; `due` lists renewals in the month after `month`.
export function monthReport({ customers, ledger, balances, rate }, month) {
  const report = { collected: 0, usd: 0, lbp: 0, owed: 0, due: [], dueTotal: 0 };
  for (const e of ledger) {
    if (e.type !== 'payment' || e.date.slice(0, 7) !== month) continue;
    report.collected += toCents(e.amount, e.currency, e.rate);
    report[e.currency.toLowerCase()] += e.amount;
  }
  for (const b of balances.values()) if (owes(b)) report.owed += b;
  const next = addMonths(month + '-01', 1).slice(0, 7);
  for (const customer of customers) for (const sub of customer.subs) {
    if (sub.expires.slice(0, 7) !== next) continue;
    report.due.push({ customer, sub });
    report.dueTotal += toCents(sub.price, sub.currency, rate);
  }
  report.due.sort((a, b) => a.sub.expires.localeCompare(b.sub.expires));
  return report;
}
