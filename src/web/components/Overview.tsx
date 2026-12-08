import { pickList } from '../../core/inventory';
import { lowStockProducts } from '../../core/report';
import type { Snapshot } from '../../core/report';
import { productName } from '../catalogue';
import { money, moneyCompact } from '../format';
import { useLang } from '../i18n';

interface OverviewProps {
  snapshot: Snapshot;
  busy: string | null;
  onRestock: (sku: string, quantity: number) => void;
  onNavigate: (tab: 'orders' | 'stock' | 'ledger') => void;
}

const STEPS = ['intro.step1', 'intro.step2', 'intro.step3', 'intro.step4'] as const;

export function Overview({ snapshot, busy, onRestock, onNavigate }: OverviewProps) {
  const { lang, t, count } = useLang();
  const low = lowStockProducts(snapshot.products);
  const picks = pickList(snapshot);
  const { metrics } = snapshot;

  const doors = [
    { id: 'orders' as const, label: t('nav.orders'), hint: t('nav.hint.orders'), count: metrics.openOrders },
    { id: 'stock' as const, label: t('nav.stock'), hint: t('nav.hint.stock'), count: metrics.lowStockCount },
    { id: 'ledger' as const, label: t('nav.ledger'), hint: t('nav.hint.ledger'), count: snapshot.movements.length },
  ];

  return (
    <div className="stack">
      <section className="intro" aria-labelledby="intro-heading">
        <div className="intro__text">
          <h2 id="intro-heading">{t('intro.title')}</h2>
          <p className="intro__body">{t('intro.body')}</p>
          <p className="intro__promise">{t('intro.promise')}</p>
        </div>
        <ol className="flow" aria-label={t('intro.stepsLabel')}>
          {STEPS.map((step, index) => (
            <li className="flow__step" key={step}>
              <span className="flow__num" aria-hidden="true">
                {index + 1}
              </span>
              <span className="flow__label">{t(step)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="tiles" aria-label={t('head.overview.title')}>
        <article className="tile">
          <p className="tile__label">{t('tile.openOrders')}</p>
          <p className="tile__value" data-testid="metric-open-orders">
            {metrics.openOrders}
          </p>
          <p className="tile__note">{t('tile.openOrdersNote', { value: money(metrics.openOrderValueMinor, lang) })}</p>
        </article>
        <article className="tile">
          <p className="tile__label">{t('tile.unitsToPick')}</p>
          <p className="tile__value" data-testid="metric-units-to-pick">
            {metrics.unitsToPick}
          </p>
          <p className="tile__note">{t('tile.unitsToPickNote')}</p>
        </article>
        <article className="tile">
          <p className="tile__label">{t('tile.lowStock')}</p>
          <p className="tile__value" data-testid="metric-low-stock">
            {metrics.lowStockCount}
          </p>
          <p className="tile__note">{t('tile.lowStockNote')}</p>
        </article>
        <article className="tile">
          <p className="tile__label">{t('tile.stockValue')}</p>
          <p className="tile__value" data-testid="metric-stock-value">
            {moneyCompact(metrics.stockValueMinor, lang)}
          </p>
          <p className="tile__note">{t('tile.stockValueNote')}</p>
        </article>
      </section>

      <section aria-labelledby="doors-heading">
        <h2 id="doors-heading" className="section-head">
          {t('intro.explore')}
        </h2>
        <div className="doors">
          {doors.map((door) => (
            <article className="door" key={door.id}>
              <header className="door__head">
                <h3>{door.label}</h3>
                <span className="door__count">{door.count}</span>
              </header>
              <p className="door__hint">{door.hint}</p>
              <button
                type="button"
                className="btn btn--small"
                onClick={() => onNavigate(door.id)}
                aria-label={`${t('intro.open')} ${door.label}`}
              >
                {t('intro.open')}
              </button>
            </article>
          ))}
        </div>
      </section>

      <div className="columns">
        <section className="panel" aria-labelledby="restock-heading">
          <header className="panel__head">
            <h2 id="restock-heading">{t('panel.restock')}</h2>
            <span className="panel__meta">
              {low.length === 0 ? t('panel.restockAllClear') : count(low.length, 'sku')}
            </span>
          </header>
          {low.length === 0 ? (
            <p className="empty">{t('panel.restockEmpty')}</p>
          ) : (
            <ul className="rows">
              {low.map((product) => (
                <li className="row" key={product.sku}>
                  <div className="row__main">
                    <p className="row__title">{productName(product, lang)}</p>
                    <p className="row__sub">
                      <span className="mono">{product.sku}</span> · {t('row.free', { n: product.available })} ·{' '}
                      {t('row.reorderAt', { n: product.reorderPoint })}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => onRestock(product.sku, 10)}
                    disabled={busy !== null}
                    aria-label={t('action.restockTenAria', { name: productName(product, lang) })}
                  >
                    {t('action.restockTen')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="pick-heading">
          <header className="panel__head">
            <h2 id="pick-heading">{t('panel.pick')}</h2>
            <span className="panel__meta">{t('panel.pickMeta')}</span>
          </header>
          {picks.length === 0 ? (
            <p className="empty">{t('panel.pickEmpty')}</p>
          ) : (
            <ul className="rows">
              {picks.map((line) => (
                <li className="row" key={line.sku}>
                  <div className="row__main">
                    <p className="row__title">{productName(line, lang)}</p>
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
        <h2 className="note__head">{t('panel.noteHead')}</h2>
        <p>{t('panel.noteBody')}</p>
      </section>
    </div>
  );
}
