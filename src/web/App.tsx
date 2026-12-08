import { useEffect, useMemo, useState } from 'react';
import type { NewOrderInput } from '../core/types';
import { createClient } from './api';
import type { ShopClient } from './api';
import { Ledger } from './components/Ledger';
import { NewOrderDialog } from './components/NewOrderDialog';
import { Orders } from './components/Orders';
import { Overview } from './components/Overview';
import { Stock } from './components/Stock';
import { useShop } from './useShop';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'Orders' },
  { id: 'stock', label: 'Stock' },
  { id: 'ledger', label: 'Ledger' },
] as const;

type TabId = (typeof TABS)[number]['id'];

const HEADINGS: Record<TabId, { title: string; sub: string }> = {
  overview: {
    title: 'Today at the desk',
    sub: 'What needs picking, what needs restocking, and what the stock is worth.',
  },
  orders: {
    title: 'Orders',
    sub: 'Allocate stock against an order, ship what is allocated, cancel what is not shipping.',
  },
  stock: {
    title: 'Stock',
    sub: 'On hand, reserved and free units for every SKU, with restock in one click.',
  },
  ledger: {
    title: 'Ledger',
    sub: 'The full movement log behind every stock number.',
  },
};

function readTab(): TabId {
  const hash = window.location.hash.replace('#', '');
  return TABS.some((option) => option.id === hash) ? (hash as TabId) : 'overview';
}

export function App({ client }: { client?: ShopClient }) {
  const shopClient = useMemo(() => client ?? createClient(), [client]);
  const { snapshot, error, busy, run, dismissError } = useShop(shopClient);
  const [tab, setTab] = useState<TabId>(readTab);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setTab(readTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: TabId) => {
    window.location.hash = `#${id}`;
    setTab(id);
  };

  const createOrder = (input: NewOrderInput) => run('create', () => shopClient.placeOrder(input));

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true" />
            <span className="brand__name">Stockroom</span>
            <span className="brand__tag">fulfilment desk</span>
          </div>
          <nav className="tabs" aria-label="Sections">
            {TABS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`tab${tab === option.id ? ' tab--active' : ''}`}
                aria-current={tab === option.id ? 'page' : undefined}
                onClick={() => go(option.id)}
              >
                {option.label}
                {option.id === 'orders' && snapshot && snapshot.metrics.openOrders > 0 && (
                  <span className="tab__count">{snapshot.metrics.openOrders}</span>
                )}
                {option.id === 'stock' && snapshot && snapshot.metrics.lowStockCount > 0 && (
                  <span className="tab__count tab__count--warn">{snapshot.metrics.lowStockCount}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="main">
        <div className="page-head">
          <div className="page-head__text">
            <p className="eyebrow">Fulfilment desk</p>
            <h1>{HEADINGS[tab].title}</h1>
            <p className="page-head__sub">{HEADINGS[tab].sub}</p>
          </div>
          <div className="page-head__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setDialogOpen(true)}
              disabled={!snapshot}
            >
              New order
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void run('reset', () => shopClient.reset())}
              disabled={busy !== null}
            >
              Reset sample data
            </button>
          </div>
        </div>

        {error && (
          <div className="banner" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn--small btn--quiet" onClick={dismissError}>
              Dismiss
            </button>
          </div>
        )}

        {!snapshot && !error && <p className="empty">Loading the fulfilment desk.</p>}

        {snapshot && tab === 'overview' && (
          <Overview
            snapshot={snapshot}
            busy={busy}
            onRestock={(sku, quantity) => void run(`restock:${sku}`, () => shopClient.restock(sku, quantity))}
          />
        )}
        {snapshot && tab === 'orders' && (
          <Orders
            snapshot={snapshot}
            busy={busy}
            onAllocate={(orderId) => void run(`allocate:${orderId}`, () => shopClient.allocate(orderId))}
            onFulfil={(orderId) => void run(`fulfil:${orderId}`, () => shopClient.fulfil(orderId))}
            onCancel={(orderId) => void run(`cancel:${orderId}`, () => shopClient.cancel(orderId))}
          />
        )}
        {snapshot && tab === 'stock' && (
          <Stock
            snapshot={snapshot}
            busy={busy}
            onRestock={(sku, quantity) => void run(`restock:${sku}`, () => shopClient.restock(sku, quantity))}
          />
        )}
        {snapshot && tab === 'ledger' && <Ledger snapshot={snapshot} />}

        {dialogOpen && snapshot && (
          <NewOrderDialog
            products={snapshot.products}
            busy={busy !== null}
            onClose={() => setDialogOpen(false)}
            onCreate={createOrder}
          />
        )}

        <footer className="foot">
          <p>Demo build with sample data. No real customers, orders or stock.</p>
          <p>
            <a href="https://github.com/mo7md2001/stockroom">Source on GitHub</a> · TypeScript, React, Node and
            Vitest
          </p>
        </footer>
      </main>
    </div>
  );
}
