import { useState } from 'react';
import type { Snapshot } from '../../core/report';
import { productName } from '../catalogue';
import { money } from '../format';
import { useLang } from '../i18n';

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
  const { t } = useLang();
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
        aria-label={t('restock.qtyAria', { sku })}
        onChange={(event) => setValue(event.target.value)}
      />
      <button
        type="submit"
        className="btn btn--small"
        disabled={!valid || busy !== null}
        aria-label={t('restock.addAria', { sku })}
      >
        {t('action.add')}
      </button>
    </form>
  );
}

export function Stock({ snapshot, busy, onRestock }: StockProps) {
  const { lang, t } = useLang();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const products = snapshot.products.filter(
    (product) =>
      needle.length === 0 ||
      product.name.toLowerCase().includes(needle) ||
      product.sku.toLowerCase().includes(needle) ||
      productName(product, lang).toLowerCase().includes(needle),
  );

  return (
    <section className="panel">
      <header className="panel__head">
        <h2>{t('stock.head')}</h2>
        <input
          className="input"
          type="search"
          placeholder={t('search.stock')}
          value={query}
          aria-label={t('search.stockAria')}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t('col.sku')}</th>
              <th scope="col">{t('col.product')}</th>
              <th scope="col" className="num">
                {t('col.price')}
              </th>
              <th scope="col" className="num">
                {t('col.onHand')}
              </th>
              <th scope="col" className="num">
                {t('col.reserved')}
              </th>
              <th scope="col" className="num">
                {t('col.free')}
              </th>
              <th scope="col" className="num">
                {t('col.reorder')}
              </th>
              <th scope="col">{t('col.state')}</th>
              <th scope="col">{t('col.restock')}</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.sku} data-testid={`stock-row-${product.sku}`}>
                <td className="mono">{product.sku}</td>
                <td>{productName(product, lang)}</td>
                <td className="num mono">{money(product.priceMinor, lang)}</td>
                <td className="num mono" data-testid={`on-hand-${product.sku}`}>
                  {product.onHand}
                </td>
                <td className="num mono">{product.reserved}</td>
                <td className="num mono">{product.available}</td>
                <td className="num mono">{product.reorderPoint}</td>
                <td>
                  {product.lowStock ? (
                    <span className="pill pill--warn">{t('state.low')}</span>
                  ) : (
                    <span className="pill pill--ok">{t('state.ok')}</span>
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
                  {t('stock.empty')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
