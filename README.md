# Stockroom

[![CI](https://github.com/mo7md2001/stockroom/actions/workflows/ci.yml/badge.svg)](https://github.com/mo7md2001/stockroom)

A stock and order fulfilment console for a small online store. Place an order, allocate it against real
stock, ship what is allocated, and trace every stock number back to the movement that changed it.

The interface is Arabic first, right to left, with an English version behind a switch in the header (and a
`?lang=en` link for each one). Both languages run the same domain code and the same components; only the
strings and the text direction change.

**Live demo:** https://mo7md2001.github.io/stockroom/

The demo runs the same domain code as the API, with state kept in your browser's local storage. There is no
sign up, no backend to wake up, and a "Reset sample data" button puts everything back.

## Two builds, not one responsive page

The desktop and the phone builds are separate components that share the domain and the strings, because a
table and a list of cards want different things from the same data. `useLayout()` picks one from a 899px
breakpoint and re-picks on resize; the tests and the screenshots can force either one.

**Desktop** uses the width it has: a side rail with the seven sections and the open order count, a page head
with the section name and its one-line purpose, a two column body, tables with a totals row, and a footer that
says what is local and what is not. The primary action sits in the head where a mouse expects it.

**Phone** is built for a thumb: a top bar with the menu, a bottom bar with the four sections people use on the
floor (Today, Orders, Stock, Reports), a "more" sheet for the rest, one column of cards, 48px tap targets, the
new-order button as a floating action, and the restock control inline on the stock card so a delivery can be
entered without opening anything. The order card expands in place instead of opening a page.

## What each screen does

- **Today** (the dashboard). It opens with what the console is for and the four steps of the flow (order,
  reserve, ship, ledger entry), then "what needs attention today" as a list of real items with a count and a
  link: orders waiting on stock, low stock SKUs, units reserved but not shipped. Below that: five figures for
  today (orders, revenue, units shipped, waiting to ship, stock value), and a strip of the day's movements.
  Someone opening it cold can read what the system does and what to do next without clicking anything.
- **Orders**: filter by status or search by reference, customer or SKU. Allocate stock, top up a partial
  allocation, ship an allocated order, or cancel one. Each card or row shows allocated/ordered units and the
  exact shortfall when a line could not be covered.
- **Stock**: on hand, reserved and free units for every SKU, a low-stock filter, and one click restocking.
- **Reports**: six documents, one question each, with a total row, a date range where it applies, print
  styles, and a CSV download of exactly the rows on screen: stock value, stock movements, fulfilment, reorder
  list, customers, products sold.
- **Analytics**: a 7/30/90 day window over shipped orders: revenue with the change against the previous window,
  orders, average order value, units, a daily revenue series, best selling products with their share of
  revenue, top customers, stock at risk (sold per day, days of cover, out/critical/low), and a split of the
  window's movements into receipts, reservations, shipments and releases.
- **Ledger**: the append only movement log behind every number on the other tabs.
- **Sync**: the state of the outbox, the device id, and a plain statement of what is local and what a server
  would have to do. See below.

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

## Reports and analytics are derived, never typed

`src/core/reports.ts` and `src/core/analytics.ts` are pure functions over the same state the screens read, so a
report cannot disagree with the screen it came from. The definitions that matter:

- Revenue counts **shipped** orders only, by ship date, in the window. Orders that are open are not revenue yet.
- The change is the current window against the window before it, same length, same rule.
- Product share is a product's shipped revenue over all shipped revenue in the window.
- Sold per day is shipped units over the days in the window; days of cover is free stock over sold per day, and
  is reported as "no cover yet" when nothing sold.
- Stock at risk is free stock at or below the reorder point, banded into out (zero free), critical (cover under
  a week) and low.
- Opening stock in the movements report is derived backwards from today's on hand and the movements in the
  window, so it always reconciles with the closing figure.

## Offline first, with an honest sync seam

The local store is the source of truth. Every action goes through the local client, is applied by the domain,
and is then written to an outbox. Nothing waits on a network call, and the app works with the network off.

What is real in this repository:

- `src/core/sync/outbox.ts`: an append only queue of operations with a device id and a sequence number.
  Operations are applied one at a time per device; if one is rejected, the ones behind it are held as
  `dependency_failed` instead of being applied on top of a missing change.
- `src/core/sync/engine.ts`: a `SyncTransport` interface with `push` and `pull`, a null transport (the demo
  default: local only, nothing leaves the browser) and an HTTP transport that posts to `/api/sync/push` and
  reads `/api/sync/pull`. Flushing is idempotent: the server keys batches by operation id, so a retried batch
  is not applied twice.
- `src/web/sync-store.ts` and `src/web/useSync.ts`: the outbox, device id and last sync time survive a reload;
  a flush runs when the tab comes back online and when the user asks for one. The status chip reports
  `local only`, `pending`, `synced`, `offline` or `error` with the reason.
- `src/server/sync.ts`: the server side of the seam, over the same domain functions: it parses a batch, applies
  each operation through the core, records accepted, rejected and dependency failures per operation, and keeps
  a journal file so a restart does not replay a batch it already accepted.

What is stubbed, plainly:

- **There is no hosted sync server.** The demo ships the null transport. The HTTP transport and the server
  endpoints are real and tested, but you have to run the server yourself and point the UI at it with
  `VITE_SYNC_URL`.
- **No authentication.** The sync endpoints accept any device id. A real deployment needs a session per device
  and a check that the device may write the store it is writing.
- **One journal file, one process.** Fine for a single small shop, not for concurrent writers or two servers.
- **No conflict merge.** Last write per operation wins by sequence; there is no field level merge and no
  user-facing conflict screen. Two devices editing the same order offline will produce one rejected operation,
  not a merge.
- **No cursors, retention or compaction.** The pull endpoint returns operations after a sequence number; the
  journal is never trimmed, and there are no tombstones for deleted rows.
- **No schema versioning or migration.** The payload is the domain's own types.

What a server would need to be real: a database with a table of applied operation ids for idempotency, per
device cursors, an auth session bound to a device, a documented merge policy for concurrent edits to the same
order, journal retention and compaction, and a health check the client can use to distinguish offline from
broken. The client side of all of that is already the seam in `src/core/sync/`.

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
- Money and dates are formatted per language; numbers stay Latin digits in both, which is what the shop's
  staff asked for.

## Structure

```
src/core/       pure TypeScript domain: types, money, inventory rules, snapshot, reports, analytics, sync
src/server/     Express API over the same core, JSON file store, sync endpoints, journals
src/web/        React UI (Vite): shells, screens, components, i18n, the local client and the sync outbox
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
| POST | `/api/sync/push` | Apply a batch of operations from one device, idempotent by operation id |
| GET | `/api/sync/pull?deviceId=…&after=…` | Operations this device has not seen yet |

## Run it

```bash
npm install
npm test            # 85 tests
npm run typecheck
npm run dev         # UI on http://localhost:5173/stockroom/
npm run server      # API on http://localhost:4000
```

To point the UI at the API instead of local storage, set `VITE_API_BASE=http://localhost:4000` before
`npm run dev`. To turn on the sync seam, set `VITE_SYNC_URL=http://localhost:4000` as well and the Sync screen
will push the outbox to the server you are running.

`npm run build` writes the static site to `docs/`, which is what GitHub Pages serves.

## Tests

`npm test` runs 85 tests with Vitest, in 11 files:

- **Domain rules (31)**: allocation, oversell guards, partial allocation and top up, fulfilment, cancellation,
  restocking, order creation, immutability, ledger balance, snapshot metrics, money arithmetic.
- **Reports and analytics (12)**: every report's rows and totals against a known state, CSV escaping, opening
  and closing stock reconciling, revenue windows and the change against the previous window, share, days of
  cover and the risk bands, movement splits.
- **Sync (13)**: outbox ordering, dependency failures, idempotent replay, rejection handling, the null and HTTP
  transports, and the server endpoints over real HTTP including a retried batch.
- **Clients (4)**: local storage persistence and reset, error messages, HTTP snapshot parsing and API errors.
- **API (9)**: real HTTP requests against an Express server on an ephemeral port, including two concurrent
  allocations of the same order (one wins, one gets a 400) and a JSON 404 for unknown routes.
- **UI (16)**: React Testing Library against the real app: both builds render their own navigation, allocate
  then ship, restock, create an order from the dialog, reports switch and CSV, analytics figures, the sync
  screen with no transport, the Arabic default with an rtl page, and switching to English while the choice is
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
- The UI tests click real buttons in the real app through React Testing Library, and they assert on the two
  builds separately, so a desktop-only fix cannot pass while the phone build is broken.
- `verifyLedger` is a second, independent check on the stock maths. The tests assert that movements add up to
  the stock numbers, so a rule that forgets to log a change fails even when the individual assertions pass.
- Every screen was rendered at 1440px and at 390px and read as an image before it was called done. The bugs
  that found: a missing column heading that printed its own key, a money cell wrapping onto two lines in a
  narrow card, and an Arabic sentence with two words run together.
- CI runs typecheck, tests and the production build on every push, so a broken change cannot sit on main
  unnoticed.

## Limitations

- One store, one warehouse, one currency. No multi location stock.
- No authentication anywhere, API or sync endpoints. Run it on localhost or behind your own proxy.
- The JSON file store is fine for one process. It is not a database for concurrent writers.
- Sync has no conflict merge, no auth and no retention: see the section above for the exact list.
- No purchase orders or supplier records: restocking is a single movement.
- No invoice, payment or customer record beyond a name on the order.
- The demo keeps state in your browser, so it is per browser and easy to reset.
- Sample products, customers and orders are invented. There are no real customers or sales figures here.

## Licence

MIT.
