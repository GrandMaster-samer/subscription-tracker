<p align="center"><img src="docs/social-preview.png" alt="Subscription Tracker" width="100%"></p>

# Subscription Tracker

<p>
<img src="https://img.shields.io/badge/JavaScript-0B1F3A?style=flat-square&logo=javascript&logoColor=F59E0B" alt="JavaScript">
<img src="https://img.shields.io/badge/PWA-works%20offline-14B8A6?style=flat-square&labelColor=0B1F3A" alt="PWA: works offline">
<img src="https://img.shields.io/badge/storage-IndexedDB-14B8A6?style=flat-square&labelColor=0B1F3A" alt="storage: IndexedDB">
</p>

A phone app for a small subscription business (satellite, sports channels, IPTV): who is due, who owes money, and a one-tap WhatsApp reminder. Arabic first (right to left), with English as an option. It is plain HTML, CSS and JavaScript with no libraries, no build step and no server.

**[▶ Try the live demo](https://grandmaster-samer.github.io/subscription-tracker/)**

## Screenshots

![Arabic screens: needs action today, renew, add customer and reports](docs/screenshot.png)

<p align="center"><img src="docs/screenshot-en.png" alt="The same app in English: today and reports" width="60%"></p>

## Features

- **Needs action today:** expired, due within 7 days, and customers who owe money
- **Quick add:** name, phone and a saved package; the price and expiry date fill in by themselves
- **Renew** for 1, 3, 6 or 12 months in two taps, with undo
- **Payments:** in full, part or not paid, in US dollars or Lebanese pounds. Each payment keeps the exchange rate of its own day, and balances are in US dollars
- **WhatsApp:** opens a ready Arabic reminder; you press send yourself
- **Customers** can have several subscriptions, an area, notes and a full account history
- **Monthly report:** collected, still owed, and renewals due next month
- **Backup and restore** to a JSON file, with a reminder after 7 days. A file is checked completely before it replaces anything
- **CSV** export, and import with a preview. Excel dates are read as day/month/year
- **Installs on the phone** and works offline

## Install on a phone

1. Open the [live page](https://grandmaster-samer.github.io/subscription-tracker/) in Chrome (Android) or Safari (iPhone).
2. Android: menu → **Add to Home screen** → **Install**. iPhone: **Share** → **Add to Home Screen**.
3. Open **Settings**, set your packages and the exchange rate, then add your first customer. The sample customers disappear by themselves.

## Your data

- Everything stays in the browser of the phone you use. Nothing is uploaded, and two phones do not sync.
- Clearing site data for `grandmaster-samer.github.io` deletes it, so save a backup every week and keep the file off the phone. The file holds customer names and numbers and is not encrypted.
- To change phones, save a backup on the old one and restore it on the new one.
- Data from version 1 is moved over automatically on first open. The old copy is left untouched.

## How renewal dates work

- Renewing early adds to the current expiry date. Renewing late starts from today.
- A customer who expires on the 31st moves to 28 February, then back to 31 March.

## For developers

```
index.html        page shell, icons and Content Security Policy
js/dates.js       date maths                js/store.js     IndexedDB
js/money.js       amounts and balances      js/forms.js     add, edit, renew, pay
js/phone.js       phone cleaning, WhatsApp  js/settings.js  settings, backup, CSV screens
js/data.js        validation, migration     js/app.js       screens and navigation
js/csv.js         CSV import and export     js/i18n.js      Arabic and English text
js/report.js      monthly report            js/ui.js        DOM helpers
sw.js             offline files             docs/DESIGN.md  design reference (Wise-inspired)
```

- Run it: `python -m http.server 8000`, then open `http://localhost:8000`.
- Test it (Node 22 or newer, nothing to install): `npm test`
- After changing any app file, run `npm test`. It prints the new `VERSION` for `sw.js`; without it, installed phones keep the old files.
- Deploy: GitHub Pages from the `main` branch, root folder.

Security: every field is validated before it is stored, text is only added to the page as text (never HTML), and a Content Security Policy blocks outside scripts. GitHub Pages cannot send custom security headers such as `frame-ancestors`.

## What I learned

- Keeping money correct: whole-number amounts, and the exchange rate saved with each payment.
- Date maths that handles month ends without drifting.
- Moving real data from `localStorage` to IndexedDB safely, and checking backup files before using them.
- Building an offline, right-to-left phone app for a real need: renewal tracking for a subscription service.

## Going back to an earlier version

Each release is tagged. Save a backup first, then redeploy the older tag. Version 1 (commit `83c7dbc`) can only show the customers as they were on the day they were moved, without later payments or renewals, so normally it is better to stay on version 2 and restore a backup.

## License

Copyright (c) 2026 Samer Monzer. All rights reserved. No permission is granted to use, copy, modify, or distribute this software without written permission from the owner.

---

Built by [Samer Monzer](https://github.com/GrandMaster-samer) · [LinkedIn](https://www.linkedin.com/in/samer-monzer-51266727a)
