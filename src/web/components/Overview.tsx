import { pickList } from '../../core/inventory';
import { formatMoney, formatMoneyCompact } from '../../core/money';
import { lowStockProducts } from '../../core/report';
import type { Snapshot } from '../../core/report';

interface OverviewProps {
  snapshot: Snapshot;
  busy: string | null;
  onRestock: (sku: string, quantity: number) => void;
}

export function Overview({ snapshot, busy, onRestock }: OverviewProps) {
  const low = lowStockProducts(snapshot.products);
  const picks = pickList(snapshot);
  const { metrics } = snapshot;

  return (
    <div className="stack">
      <section className="tiles" aria-label="Key numbers">
        <article className="tile">
          <p className="tile__label">Open orders</p>
          <p className="tile__value" data-testid="metric-open-orders">
            {metrics.openOrders}
          </p>
          <p className="tile__note">{formatMoney(metrics.openOrderValueMinor)} in open value</p>
        </article>
        <article className="tile">
          <p className="tile__label">Units to pick</p>
          <p className="tile__value" data-testid="metric-units-to-pick">
            {metrics.unitsToPick}
          </p>
          <p className="tile__note">Reserved against stock right now</p>
        </article>
        <article className="tile">
          <p className="tile__label">Low stock SKUs</p>
          <p className="tile__value" data-testid="metric-low-stock">
            {metrics.lowStockCount}
          </p>
          <p className="tile__note">At or below their reorder point</p>
        </article>
        <article className="tile">
          <p className="tile__label">Stock at cost</p>
          <p className="tile__value" data-testid="metric-stock-value">
            {formatMoneyCompact(metrics.stockValueMinor)}
          </p>
          <p className="tile__note">On hand at selling price</p>
        </article>
      </section>

      <div className="columns">
        <section className="panel" aria-labelledby="restock-heading">
          <header className="panel__head">
            <h2 id="restock-heading">Needs restocking</h2>
            <span className="panel__meta">{low.length === 0 ? 'all clear' : `${low.length} SKUs`}</span>
          </header>
          {low.length === 0 ? (
            <p className="empty">Every SKU is above its reorder point.</p>
          ) : (
            <ul className="rows">
              {low.map((product) => (
                <li className="row" key={product.sku}>
                  <div className="row__main">
                    <p className="row__title">{product.name}</p>
                    <p className="row__sub">
                      <span className="mono">{product.sku}</span> · {product.available} free, reorder at{' '}
                      {product.reorderPoint}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => onRestock(product.sku, 10)}
                    disabled={busy !== null}
                    aria-label={`Restock ${product.name} with 10 units`}
                  >
                    +10
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="pick-heading">
          <header className="panel__head">
            <h2 id="pick-heading">Pick list</h2>
            <span className="panel__meta">reserved units by SKU</span>
          </header>
          {picks.length === 0 ? (
            <p className="empty">Nothing is reserved. Allocate an order to build a pick list.</p>
          ) : (
            <ul className="rows">
              {picks.map((line) => (
                <li className="row" key={line.sku}>
                  <div className="row__main">
                    <p className="row__title">{line.name}</p>
                    <p className="row__sub mono">{line.sku}</p>
                  </div>
                  <span className="count">{line.quantity}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel panel--note">
        <h2 className="note__head">How the numbers move</h2>
        <p>
          Stock only changes through a recorded movement. Allocating an order reserves units, fulfilling it
          removes them from stock, cancelling returns the reservation, and a restock adds units. The ledger tab
          lists every movement, and these totals always match it.
        </p>
      </section>
    </div>
  );
}
