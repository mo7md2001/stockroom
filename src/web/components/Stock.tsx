import { useState } from 'react';
import { formatMoney } from '../../core/money';
import type { Snapshot } from '../../core/report';

interface StockProps {
  snapshot: Snapshot;
  busy: string | null;
  onRestock: (sku: string, quantity: number) => void;
}

function RestockControl({
  sku,
  busy,
  onRestock,
}: {
  sku: string;
  busy: string | null;
  onRestock: (sku: string, quantity: number) => void;
}) {
  const [value, setValue] = useState('10');
  const quantity = Number(value);
  const valid = Number.isSafeInteger(quantity) && quantity > 0;

  return (
    <form
      className="restock"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) {
          onRestock(sku, quantity);
        }
      }}
    >
      <input
        className="input input--qty"
        inputMode="numeric"
        value={value}
        aria-label={`Restock quantity for ${sku}`}
        onChange={(event) => setValue(event.target.value)}
      />
      <button
        type="submit"
        className="btn btn--small"
        disabled={!valid || busy !== null}
        aria-label={`Add stock for ${sku}`}
      >
        Add
      </button>
    </form>
  );
}

export function Stock({ snapshot, busy, onRestock }: StockProps) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const products = snapshot.products.filter(
    (product) =>
      needle.length === 0 ||
      product.name.toLowerCase().includes(needle) ||
      product.sku.toLowerCase().includes(needle),
  );

  return (
    <section className="panel">
      <header className="panel__head">
        <h2>Catalogue and stock</h2>
        <input
          className="input"
          type="search"
          placeholder="Filter by name or SKU"
          value={query}
          aria-label="Filter products"
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">SKU</th>
              <th scope="col">Product</th>
              <th scope="col" className="num">
                Price
              </th>
              <th scope="col" className="num">
                On hand
              </th>
              <th scope="col" className="num">
                Reserved
              </th>
              <th scope="col" className="num">
                Free
              </th>
              <th scope="col" className="num">
                Reorder at
              </th>
              <th scope="col">State</th>
              <th scope="col">Restock</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.sku} data-testid={`stock-row-${product.sku}`}>
                <td className="mono">{product.sku}</td>
                <td>{product.name}</td>
                <td className="num mono">{formatMoney(product.priceMinor)}</td>
                <td className="num mono" data-testid={`on-hand-${product.sku}`}>
                  {product.onHand}
                </td>
                <td className="num mono">{product.reserved}</td>
                <td className="num mono">{product.available}</td>
                <td className="num mono">{product.reorderPoint}</td>
                <td>
                  {product.lowStock ? (
                    <span className="pill pill--warn">Low</span>
                  ) : (
                    <span className="pill pill--ok">OK</span>
                  )}
                </td>
                <td>
                  <RestockControl sku={product.sku} busy={busy} onRestock={onRestock} />
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={9} className="empty">
                  No product matches that filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
