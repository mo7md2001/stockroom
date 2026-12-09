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

## One app, four sections

The header carries the four sections, with the open order count and the low stock count on their tabs, and the
language switch. The page head names the section and its one-line purpose, and holds the primary action (new
order) and the reset control where a mouse expects them.

It is one responsive build, not two: the figure tiles and the two column body on a desktop, the tiles going to
two columns at 1000px and everything to a single column at 760px, with the section tabs scrolling sideways on a
phone. The console does four things, and each of them is finished rather than a stub.

## What each screen does

- **Overview** (the dashboard). It opens with what the console is for and the four steps of the flow (order,
  reserve, ship, ledger entry). Below that: four figures for today (open orders with their value, units to pick,
  low stock SKUs, stock value), doors into the other three sections with their current counts, a restock panel
  that lists the SKUs at or below their reorder point with the free units and a one click "+10", and the pick
  list aggregated across every open order. Someone opening it cold can read what the system does and what to do
  next without clicking anything.
- **Orders**: filter by status (open, pending, partially allocated, allocated, shipped, cancelled) or search by
  reference, customer or SKU. Allocate stock, top up a partial allocation, ship an allocated order, or cancel
  one. Each row shows allocated/ordered units and the order total, and expands in place to its lines, with the
  exact shortfall marked on any line that could not be covered.
- **Stock**: on hand, reserved and free units for every SKU, a low stock flag, and restocking inline on the row.
- **Ledger**: the append only movement log behind every number on the other tabs, newest first, with the reason
  for each change, the on hand and reserved deltas, and a note naming the order it belongs to.

## The rules the code actually enforces

These are the parts worth reading, all in `src/core/inventory.ts`:

- **No overselling.** Allocation reserves `min(requested, free)` units. Free stock is on hand minus what other
  orders have already reserved. An order that cannot be covered becomes `partially_allocated` and reports the
  exact shortfall per line.
- **Only fully allocated orders ship.** `fulfilOrder` moves reserved units out of stock and refuses anything that
  is still short, so a warehouse never ships a line it does not have.
- **Cancelling returns reservations.** Stock is not touched, only the reservation, so free stock comes back
  immediately. An order that already shipped cannot be cancelled.
- **Re-allocating tops up.** Running allocation again on a partial order takes only what is still missing, which
  is what you want after a delivery arrives.
- **Every change is a movement.** On hand and reserved stock can only change through a recorded row in the
  ledger, and `verifyLedger` checks that the movements add up to the current stock. The seed data is generated
  by running real domain operations, so the sample data set has to balance too.
- **Money is integer minor units.** Prices are piasters, never floats. Line totals are integer arithmetic,
  fractional minor units are rejected rather than rounded, and formatting is deterministic.

## Every number on screen is derived, never typed

`src/core/report.ts` builds the snapshot the UI reads: free stock and the low stock flag per product, stock
value, order totals and the exact shortfall per order, and the dashboard metrics (open orders, units to pick,
low stock count, stock value). It is a pure function over the same state the screens act on, so a figure cannot
disagree with the rows beneath it. `verifyLedger` is a second, independent check: it recomputes each SKU from
its movements and reports the ones that do not reconcile, and the console shows that result on the page.

## Where the state lives

The browser demo is the default: `src/web/api.ts` gives the UI a local client that applies the domain to
`localStorage`, so every action is instant and nothing leaves the page.

The same UI talks to the API when it is built with `VITE_API_BASE`: the HTTP client in the same file posts to
the endpoints below and the server applies the identical core functions to a JSON file on disk. The only
difference between the two is where the state lives, which is what makes the demo trustworthy.

## Two languages, one build

- `src/web/i18n.tsx` holds both dictionaries in one typed object. The Arabic dictionary is typed as
  `Record<MessageKey, string>` over the English keys, so a missing translation is a type error, not a bug found
  in the browser.
- `LangProvider` reads `?lang`, then `localStorage`, then falls back to Arabic, and writes `lang`/`dir` on the
  page so the whole layout mirrors.
- The stylesheet uses logical properties only (`margin-inline`, `padding-inline`, `border-inline-start`,
  `text-align: end`), so there is no separate RTL stylesheet to drift out of sync.
- The domain keeps English audit notes in the ledger (that is the record), and the UI rebuilds the sentence
  in the reader's language from the movement type, so an Arabic reader never gets an English ledger.
- Money and dates are formatted per language; numbers stay Latin digits in both, which is what the shop's
  staff asked for.

## Structure

```
src/core/       pure TypeScript domain: types, money, inventory rules, snapshot, fixtures, in memory store
src/server/     Express API over the same core, JSON file store
src/web/        React UI (Vite): app shell, the four screens, components, i18n, local and HTTP clients
scripts/        seed builder
```

### API

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/health` | Whether the ledger balances, and when the snapshot was taken |
| GET | `/api/state` | Full snapshot: products, orders, movements, metrics, ledger check |
| POST | `/api/orders` | Create an order |
| POST | `/api/orders/:id/allocate` | Reserve stock, returns shortfalls |
| POST | `/api/orders/:id/fulfil` | Ship an allocated order |
| POST | `/api/orders/:id/cancel` | Cancel and release reservations |
| POST | `/api/products/:sku/restock` | Add stock |

Mutations are serialised behind a lock, so two allocations of the same order cannot interleave.

## Run it

```bash
npm install
npm test            # 52 tests
npm run typecheck
npm run dev         # UI on http://localhost:5173/stockroom/
npm run server      # API on http://localhost:4000
npm run seed        # rebuild data/seed.json from real domain operations
```

To point the UI at the API instead of local storage, set `VITE_API_BASE=http://localhost:4000` before
`npm run dev`. `npm run build` writes the static site to `docs/`, which is what GitHub Pages serves.

## Tests

`npm test` runs 52 tests with Vitest, in 6 files:

- **Domain rules (27)**: allocation, oversell guards, partial allocation and top up, fulfilment refusals,
  cancellation, restocking, order creation and numbering, immutability of the input state, the pick list, a
  movement log kept in balance through a mixed sequence, and the check that catches a stock number the log
  cannot explain. Money formatting, signs, rejecting fractional minor units, conversion, and arithmetic
  without floating point drift.
- **Snapshot (4)**: the dashboard figures, free stock and low stock flags per product, order totals and
  shortfall, and the low stock ordering.
- **API (9)**: real HTTP requests against an Express server on an ephemeral port, covering the order lifecycle,
  a shortfall that refuses to ship, a malformed order, a 404 for an unknown order, restocking, two concurrent
  allocations of the same order (one wins, one is refused), and a JSON 404 for unknown routes.
- **Browser client (4)**: local storage persistence and reset, error messages, HTTP snapshot parsing and API
  errors.
- **UI (8)**: React Testing Library against the real app: the dashboard figures, the explanation on the first
  screen, allocate then ship, restock from the stock tab, creating an order from the dialog, the ledger in the
  reader's language, the Arabic default with an rtl page, and switching to English while the choice is
  remembered.

CI runs typecheck, tests and the production build on every push (`.github/workflows/ci.yml`).

## How this was built, and how it was checked

This project was built with an AI coding assistant. The scope, the domain rules and the stack were fixed
before any code was written: a fulfilment slice rather than a whole ERP, no overselling, ship only what is
allocated, every stock change logged, TypeScript with React and Node, and tests for the rules rather than for a
coverage number.

What makes the result trustworthy is not that the code was generated, it is that the behaviour is pinned down:

- Every rule has a test for the case it allows and a test for the case it refuses. Overselling, shipping a
  partial order and cancelling a shipped order are all tested refusals, not just documented intentions.
- The API tests drive a real HTTP server on an ephemeral port instead of mocking the framework, including two
  concurrent allocations of the same order.
- The UI tests click real buttons in the real app through React Testing Library, including the Arabic default
  and the language switch.
- `verifyLedger` is a second, independent check on the stock maths, so a rule that forgets to log a change
  fails even when the individual assertions pass.
- CI runs typecheck, tests and the production build on every push, so a broken change cannot sit on main
  unnoticed.

## Limitations

- One store, one warehouse, one currency. No multi location stock.
- No authentication anywhere. Run it on localhost or behind your own proxy.
- The JSON file store is fine for one process. It is not a database for concurrent writers.
- No purchase orders or supplier records: restocking is a single movement.
- No invoice, payment or customer record beyond a name on the order.
- No reports screen, no CSV export and no charts: the four sections are the whole console.
- The demo keeps state in your browser, so it is per browser and easy to reset.
- Sample products, customers and orders are invented. There are no real customers or sales figures here.

## Licence

MIT.
