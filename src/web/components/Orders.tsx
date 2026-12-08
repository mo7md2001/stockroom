import { Fragment, useState } from 'react';
import type { OrderView, Snapshot } from '../../core/report';
import { customerName, productName } from '../catalogue';
import { formatWhen, money } from '../format';
import { useLang } from '../i18n';
import { StatusPill } from './StatusPill';

type Filter = 'all' | 'open' | 'fulfilled' | 'cancelled';

const FILTERS: Filter[] = ['all', 'open', 'fulfilled', 'cancelled'];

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
  const { lang, t } = useLang();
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
        <div className="filters" role="group" aria-label={t('filter.label')}>
          {FILTERS.map((id) => (
            <button
              key={id}
              type="button"
              className={`chip${filter === id ? ' chip--active' : ''}`}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {t(`filter.${id}`)}
              {id === 'all' && <span className="chip__count">{counts.all}</span>}
              {id === 'open' && <span className="chip__count">{counts.open}</span>}
            </button>
          ))}
        </div>
        <input
          className="input"
          type="search"
          placeholder={t('search.orders')}
          aria-label={t('search.ordersAria')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t('col.order')}</th>
              <th scope="col">{t('col.customer')}</th>
              <th scope="col">{t('col.placed')}</th>
              <th scope="col" className="num">
                {t('col.allocated')}
              </th>
              <th scope="col" className="num">
                {t('col.total')}
              </th>
              <th scope="col">{t('col.status')}</th>
              <th scope="col">{t('col.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const open = expanded === order.id;
              return (
                <Fragment key={order.id}>
                  <tr className={open ? 'is-open' : undefined} onClick={() => setExpanded(open ? null : order.id)}>
                    <td>
                      <button
                        type="button"
                        className="link"
                        aria-expanded={open}
                        aria-label={t('row.showLines', { ref: order.reference })}
                      >
                        <span className="mono">{order.reference}</span>
                        <span className="link__caret" aria-hidden="true">
                          {open ? '−' : '+'}
                        </span>
                      </button>
                    </td>
                    <td>{customerName(order.customer, lang)}</td>
                    <td className="mono nowrap">{formatWhen(order.placedAt, lang)}</td>
                    <td className="num mono">
                      {order.allocatedUnits}/{order.units}
                    </td>
                    <td className="num mono">{money(order.totalMinor, lang)}</td>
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
                            aria-label={t('aria.allocate', { ref: order.reference })}
                          >
                            {order.status === 'partially_allocated' ? t('action.topUp') : t('action.allocate')}
                          </button>
                        )}
                        {order.status === 'allocated' && (
                          <button
                            type="button"
                            className="btn btn--small btn--primary"
                            disabled={busy !== null}
                            onClick={() => onFulfil(order.id)}
                            aria-label={t('aria.fulfil', { ref: order.reference })}
                          >
                            {t('action.fulfil')}
                          </button>
                        )}
                        {isOpen(order) && (
                          <button
                            type="button"
                            className="btn btn--small btn--quiet"
                            disabled={busy !== null}
                            onClick={() => onCancel(order.id)}
                            aria-label={t('aria.cancel', { ref: order.reference })}
                          >
                            {t('action.cancel')}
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
                              <th scope="col">{t('col.sku')}</th>
                              <th scope="col">{t('col.product')}</th>
                              <th scope="col" className="num">
                                {t('col.ordered')}
                              </th>
                              <th scope="col" className="num">
                                {t('col.allocated')}
                              </th>
                              <th scope="col" className="num">
                                {t('col.unitPrice')}
                              </th>
                              <th scope="col" className="num">
                                {t('col.lineTotal')}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {order.lines.map((line) => {
                              const product = snapshot.products.find((item) => item.sku === line.sku);
                              return (
                                <tr key={line.sku}>
                                  <td className="mono">{line.sku}</td>
                                  <td>{product ? productName(product, lang) : line.sku}</td>
                                  <td className="num mono">{line.quantity}</td>
                                  <td className="num mono">
                                    {line.allocated}
                                    {line.allocated < line.quantity && (
                                      <span className="short"> {t('row.short', { n: line.quantity - line.allocated })}</span>
                                    )}
                                  </td>
                                  <td className="num mono">{money(line.unitPriceMinor, lang)}</td>
                                  <td className="num mono">{money(line.quantity * line.unitPriceMinor, lang)}</td>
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
                  {t('orders.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
