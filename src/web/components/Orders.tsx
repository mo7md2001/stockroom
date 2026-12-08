import { Fragment, useState } from 'react';
import { formatMoney } from '../../core/money';
import type { OrderView, Snapshot } from '../../core/report';
import { formatWhen } from '../format';
import { StatusPill } from './StatusPill';

type Filter = 'all' | 'open' | 'fulfilled' | 'cancelled';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'fulfilled', label: 'Fulfilled' },
  { id: 'cancelled', label: 'Cancelled' },
];

function isOpen(order: OrderView): boolean {
  return order.status === 'pending' || order.status === 'partially_allocated' || order.status === 'allocated';
}

function matches(order: OrderView, filter: Filter): boolean {
  if (filter === 'all') {
    return true;
  }
  if (filter === 'open') {
    return isOpen(order);
  }
  return order.status === filter;
}

interface OrdersProps {
  snapshot: Snapshot;
  busy: string | null;
  onAllocate: (orderId: string) => void;
  onFulfil: (orderId: string) => void;
  onCancel: (orderId: string) => void;
}

export function Orders({ snapshot, busy, onAllocate, onFulfil, onCancel }: OrdersProps) {
  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const orders = snapshot.orders.filter((order) => {
    if (!matches(order, filter)) {
      return false;
    }
    if (needle.length === 0) {
      return true;
    }
    return (
      order.reference.toLowerCase().includes(needle) ||
      order.customer.toLowerCase().includes(needle) ||
      order.lines.some((line) => line.sku.toLowerCase().includes(needle))
    );
  });

  const counts = {
    all: snapshot.orders.length,
    open: snapshot.orders.filter(isOpen).length,
  };

  return (
    <section className="panel">
      <header className="panel__head panel__head--stack">
        <div className="filters" role="group" aria-label="Filter orders">
          {FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`chip${filter === option.id ? ' chip--active' : ''}`}
              aria-pressed={filter === option.id}
              onClick={() => setFilter(option.id)}
            >
              {option.label}
              {option.id === 'all' && <span className="chip__count">{counts.all}</span>}
              {option.id === 'open' && <span className="chip__count">{counts.open}</span>}
            </button>
          ))}
        </div>
        <input
          className="input"
          type="search"
          placeholder="Search reference, customer or SKU"
          aria-label="Search orders"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Customer</th>
              <th scope="col">Placed</th>
              <th scope="col" className="num">
                Allocated
              </th>
              <th scope="col" className="num">
                Total
              </th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const open = expanded === order.id;
              return (
                <Fragment key={order.id}>
                  <tr
                    className={open ? 'is-open' : undefined}
                    onClick={() => setExpanded(open ? null : order.id)}
                  >
                    <td>
                      <button
                        type="button"
                        className="link"
                        aria-expanded={open}
                        aria-label={`Show lines for ${order.reference}`}
                      >
                        <span className="mono">{order.reference}</span>
                        <span className="link__caret" aria-hidden="true">
                          {open ? '−' : '+'}
                        </span>
                      </button>
                    </td>
                    <td>{order.customer}</td>
                    <td className="mono nowrap">{formatWhen(order.placedAt)}</td>
                    <td className="num mono">
                      {order.allocatedUnits}/{order.units}
                    </td>
                    <td className="num mono">{formatMoney(order.totalMinor)}</td>
                    <td>
                      <StatusPill status={order.status} />
                    </td>
                    <td>
                      <div className="actions" onClick={(event) => event.stopPropagation()}>
                        {(order.status === 'pending' || order.status === 'partially_allocated') && (
                          <button
                            type="button"
                            className="btn btn--small btn--primary"
                            disabled={busy !== null}
                            onClick={() => onAllocate(order.id)}
                            aria-label={`Allocate stock for ${order.reference}`}
                          >
                            {order.status === 'partially_allocated' ? 'Top up' : 'Allocate'}
                          </button>
                        )}
                        {order.status === 'allocated' && (
                          <button
                            type="button"
                            className="btn btn--small btn--primary"
                            disabled={busy !== null}
                            onClick={() => onFulfil(order.id)}
                            aria-label={`Fulfil ${order.reference}`}
                          >
                            Fulfil
                          </button>
                        )}
                        {isOpen(order) && (
                          <button
                            type="button"
                            className="btn btn--small btn--quiet"
                            disabled={busy !== null}
                            onClick={() => onCancel(order.id)}
                            aria-label={`Cancel ${order.reference}`}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {open && (
                    <tr className="detail">
                      <td colSpan={7}>
                        <table className="table table--inner">
                          <thead>
                            <tr>
                              <th scope="col">SKU</th>
                              <th scope="col">Product</th>
                              <th scope="col" className="num">
                                Ordered
                              </th>
                              <th scope="col" className="num">
                                Allocated
                              </th>
                              <th scope="col" className="num">
                                Unit price
                              </th>
                              <th scope="col" className="num">
                                Line total
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {order.lines.map((line) => {
                              const product = snapshot.products.find((item) => item.sku === line.sku);
                              return (
                                <tr key={line.sku}>
                                  <td className="mono">{line.sku}</td>
                                  <td>{product?.name ?? line.sku}</td>
                                  <td className="num mono">{line.quantity}</td>
                                  <td className="num mono">
                                    {line.allocated}
                                    {line.allocated < line.quantity && (
                                      <span className="short"> {line.quantity - line.allocated} short</span>
                                    )}
                                  </td>
                                  <td className="num mono">{formatMoney(line.unitPriceMinor)}</td>
                                  <td className="num mono">{formatMoney(line.quantity * line.unitPriceMinor)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  No orders match this view.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
