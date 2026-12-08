# Stockroom

[![CI](https://github.com/mo7md2001/stockroom/actions/workflows/ci.yml/badge.svg)](https://github.com/mo7md2001/stockroom/actions/workflows/ci.yml)

A stock and order fulfilment console for a small online store. Place an order, allocate it against real
stock, ship what is allocated, and trace every stock number back to the movement that changed it.

The interface is Arabic first, right to left, with an English version behind a switch in the header (and a
`?lang=en` link for each one). Both languages run the same domain code and the same components; only the
strings and the text direction change.

**Live demo:** https://mo7md2001.github.io/stockroom/

The demo runs the same domain code as the API, with state kept in your browser's local storage. There is no
sign up, no backend to wake up, and a "Reset sample data" button puts everything back.

The first screen in Arabic (right to left) and the same screen after switching to English are the two
pictures the live demo opens on; open the link above and use the switch in the header.

## What it does

- **Overview**: open orders, units waiting to be picked, low stock SKUs, and the value of stock on hand.
- **Orders**: filter by status or search by reference, customer or SKU. Allocate stock, top up a partial
  allocation, ship an allocated order, or cancel one.
- **Stock**: on hand, reserved and free units for every SKU with one click restocking.
- **Ledger**: the append only movement log behind every number on the other tabs.

The first screen explains the system before it shows numbers: what the console does, the four steps of the
flow (order, reserve, ship, ledger entry), and a card per section saying where it goes.

## The rules the code actually enforces

These are the parts worth reading, all in `src/core/inventory.ts`:

- **No overselling.** Allocation reserves `min(requested, free)` units. Free stock is on hand minus what other
  orders have already reserved. An order that cannot be covered becomes `partially_allocated` and reports the
  exact shortfall per line.
- **Only fully allocated orders ship.** `fulfil` moves reserved units out of stock and refuses anything that is
  still short, so a warehouse never ships a line it does not have.
- **Cancelling returns reservations.** Stock is not touched, only the reservation, so free stock comes back
  immediately.
- **Re-allocating tops up.** Running allocation again on a partial order takes only what is still missing, which
  is what you want after a delivery arrives.
- **Every change is a movement.** On hand and reserved stock can only change through a recorded row in the
  ledger, and `verifyLedger` checks that the movements add up to the current stock. The seed data is generated
  by running real domain operations, so the sample data set has to balance too.
- **Money is integer minor units.** Prices are piasters, never floats. Line totals are integer arithmetic and
  formatting is deterministic.

## Two languages, one build

- `src/web/i18n.tsx` holds both dictionaries in one typed object. The Arabic dictionary is typed as
  `Record<MessageKey, string>` over the English keys, so a missing translation is a type error, not a bug found
  in the browser.
- `LangProvider` reads `?lang`, then `localStorage`, then falls back to Arabic, and writes `lang`/`dir` on the
  page so the whole layout mirrors.
- The stylesheet uses logical properties only (`margin-inline`, `border-inline-start`, `text-align: end`), so
  there is no separate RTL stylesheet to drift out of sync.
- The domain keeps English audit notes in the ledger (that is the record), and the UI rebuilds the sentence
  in the reader's language from the movement type, so an Arabic reader never gets an English ledger.

## Structure

```
src/core/       pure TypeScript domain: types, money, inventory rules, snapshot builder, store interface
src/server/     Express API over the same core, JSON file persistence with atomic writes, request lock
src/web/        React UI (Vite), the API client, and a local client for the deployed demo
scripts/        seed builder
```

The API and the browser demo share the exact same domain functions. The only difference is where state lives:
a JSON file on the server, `localStorage` in the browser.

### API

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/state` | Full snapshot: products, orders, movements, metrics, ledger check |
| POST | `/api/orders` | Create an order |
| POST | `/api/orders/:id/allocate` | Reserve stock, returns shortfalls |
| POST | `/api/orders/:id/fulfil` | Ship an allocated order |
| POST | `/api/orders/:id/cancel` | Cancel and release reservations |
| POST | `/api/products/:sku/restock` | Add stock |

## Run it

```bash
npm install
npm test            # 52 tests
npm run typecheck
npm run dev         # UI on http://localhost:5173/stockroom/
npm run server      # API on http://localhost:4000
```

To point the UI at the API instead of local storage, set `VITE_API_BASE=http://localhost:4000` before
`npm run dev`.

`npm run build` writes the static site to `docs/`, which is what GitHub Pages serves.

## Tests

`npm test` runs 52 tests with Vitest:

- **Domain rules (31)**: allocation, oversell guards, partial allocation and top up, fulfilment, cancellation,
  restocking, order creation, immutability, ledger balance, snapshot metrics.
- **API (9)**: real HTTP requests against an Express server on an ephemeral port, including two concurrent
  allocations of the same order (one wins, one gets a 400) and a JSON 404 for unknown routes.
- **UI (8)**: React Testing Library against the real app with the local client: dashboard totals, the
  explaining first screen, allocate then ship, restock, creating an order from the dialog, the ledger in
  Arabic, the Arabic default with an rtl page, and switching to English while the choice is remembered.
- **Clients (4)**: local storage persistence and reset, error messages, HTTP snapshot parsing and API errors.

CI runs typecheck, tests and the production build on every push (`.github/workflows/ci.yml`).

## How this was built, and how it was checked

This project was built with an AI coding assistant. The scope, the domain rules and the stack were fixed
before any code was written: a fulfilment slice rather than a whole ERP, no overselling, ship only what is
allocated, every stock change logged, TypeScript with React and Node, and tests for the rules rather than for a
coverage number.

The assistant wrote the code and the tests from that brief. What makes the result trustworthy is not that the
code was generated, it is that the behaviour is pinned down:

- Every rule has a test for the case it allows and a test for the case it refuses. Overselling, shipping a
  partial order and cancelling a shipped order are all tested refusals, not just documented intentions.
- The API tests drive a real HTTP server on an ephemeral port instead of mocking the framework, including two
  concurrent allocations of the same order.
- The UI tests click real buttons in the real app through React Testing Library.
- `verifyLedger` is a second, independent check on the stock maths. The tests assert that movements add up to
  the stock numbers, so a rule that forgets to log a change fails even when the individual assertions pass.
- CI runs typecheck, tests and the production build on every push, so a broken change cannot sit on main
  unnoticed.

Two mistakes the tests caught while building it: the first snapshot test compared stock on hand against
available stock and failed, and the dashboard totals test expected the wrong low stock count. In both cases the
question was which number was actually right, and the fix went into the code or the expectation after working
that out, not into loosening the assertion.

## Limitations

- One store, one warehouse, one currency. No multi location stock.
- No authentication. The API is meant to run on localhost or behind your own proxy.
- The JSON file store is fine for one process. It is not a database for concurrent writers.
- No purchase orders or supplier records: restocking is a single movement.
- The demo keeps state in your browser, so it is per browser and easy to reset.
- Sample products, customers and orders are invented. There are no real customers or sales figures here.

## Licence

MIT.
