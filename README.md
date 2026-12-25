# LedgerFlow

A calm, offline-first personal finance app — a complete, from-scratch rework of the classic Monefy workflow, built as a fast static PWA with no frameworks, no trackers, and no bank logins.

**Live app:** https://mail2adnanyazik-bit.github.io/ledgerflow/

---

## Highlights

- **Two-tap expense & income entry** — big amount field with a built-in calculator (`12+3`, `×`, `÷`, backspace, clear), category grid, account chips, date, note, and repeat schedule.
- **See where money goes** — SVG donut breakdown by category, monthly/weekly pie toggle, and a 6-month cash-flow chart. Completely hand-drawn, no chart library.
- **Budgets that keep score** — overall monthly or weekly budget plus optional caps per category, with progress rings, "left to spend", "safe to spend per day", and a duplicate-budget guard.
- **Multiple accounts & currencies** — cash, cards, savings, travel wallets; 158 currencies with editable manual exchange rates, per-account currency, and a selectable base currency.
- **Recurring transactions** — daily, weekly, monthly, yearly, or custom cadence ("every 2 weeks"). Create from a blank template or from any transaction. Pause/resume, edit the series, and posted history stays put even if you delete the schedule. Missed occurrences are caught up automatically on next open.
- **Savings goals** — targets with optional due dates, add-money / withdraw flows with balance checks, and quick "add to goal" from any expense.
- **Custom categories** — pick from 18 icons and 12 colors, separate expense/income tabs, and safe deletion (transactions fall back to *Uncategorized*).
- **Search & filters** — full-text search over notes, categories, accounts and amounts; filter by type, account, or category; plus month/period navigation and CSV export.
- **Privacy first** — a 4-digit PIN lock with configurable auto-lock (immediately, 1, 5, 15 minutes, never), stored only as a salted hash on your device.
- **Backups you own** — export/restore a complete JSON backup, or export/import CSV for spreadsheets (handles quoted fields, unknown accounts/categories, and skips invalid rows).
- **Dark mode** — light, dark, or follow system; the preference persists across reloads.
- **Installable PWA** — manifest, maskable icons, app shortcuts (*New expense*, *New income*, *New transfer*) and a service worker that precaches the whole shell so it works offline.
- **Onboarding** — name, base currency guess, and an optional realistic sample dataset (6 months, 150+ transactions) so you can explore budgets and charts instantly. Erase it anytime with *Erase all data*.

## Tech

- Plain HTML, CSS, and vanilla ES2017+ — no build step, no dependencies, no CDN calls.
- Vendored fonts (Inter and Instrument Serif) served locally.
- Persistence in IndexedDB (`ledgerflow` database); settings and PIN live there too (theme also mirrored to `localStorage` so it applies before paint).
- Small namespace-based architecture: `LF` for app logic and views, `LFAuth` for PIN, `LDB` for storage, `LF_CURRENCIES` for the currency catalogue.

```
index.html          landing page + app shell + modal/lock roots
css/style.css       design tokens, base components, modal/lock primitives
css/landing.css     marketing page styles
css/app.css         app layout, views, tx modal, sheets, responsive rules
js/currencies.js    158-currency catalogue with default USD rates
js/db.js            IndexedDB wrapper + defaults/seeding
js/core.js          shared state, dates, periods, money formatting, SVG charts, toasts, modals
js/auth.js          PIN hashing, lock screen keypad, auto-lock
js/views.js         overview, transactions, accounts, categories
js/views2.js        budgets, goals, recurring, settings
js/txmodal.js       calculator + add/edit transaction & recurring templates
js/modals.js        account/category/budget forms
js/modals2.js       goals, recurring edit, currency manager, PIN modals, onboarding
js/sample.js        deterministic sample dataset loader
js/actions.js       router, delegated events, exports/imports, boot
sw.js               service worker (precache + network-first navigation)
manifest.json       PWA manifest
fonts/              local woff2 fonts
icon-*.svg/png       app icons
```

## Run locally

```bash
cd ledgerflow
python3 -m http.server 5173
# open http://localhost:5173
```

Any static file server works. A service worker requires `localhost` or HTTPS.

## Deploy

The repository is served directly by GitHub Pages from the `main` branch root. Push to `main` and the site rebuilds automatically.

## Backup formats

**JSON** (`Export JSON`) — `{ app: "LedgerFlow", version: 1, exportedAt, data: { transactions, accounts, categories, budgets, goals, recurring, settings } }`. PIN hash/salt are deliberately excluded from exports. Restoring replaces all local data.

**CSV** (`Export CSV`) — UTF-8 with BOM, CRLF, header:

```
Date,Type,Amount,Currency,Account,To Account,Category,Note
```

- `Type` is `expense`, `income`, or `transfer`; `Amount` is always positive and stored in the account's currency.
- Importing a CSV creates missing accounts (with the row's currency) and categories, sets transfer destination accounts by name, and reports how many rows were skipped when a row is malformed.
- Dates must be `YYYY-MM-DD`.

## Data & privacy

Everything is stored on your device in IndexedDB. Nothing is uploaded, there is no analytics, no ads, and no third-party network requests. Clearing site data or pressing **Erase all data** removes the local ledger permanently, so export a JSON backup first.
