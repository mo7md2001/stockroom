import type { MovementReason } from '../../core/types';
import type { Snapshot } from '../../core/report';
import { formatDelta, formatWhen, movementNote, reasonLabel } from '../format';
import { useLang } from '../i18n';

const reasonTone: Record<MovementReason, string> = {
  restock: 'ok',
  allocation: 'info',
  release: 'muted',
  fulfilment: 'neutral',
};

export function Ledger({ snapshot }: { snapshot: Snapshot }) {
  const { lang, t, count } = useLang();
  const references = new Map(snapshot.orders.map((order) => [order.id, order.reference]));

  return (
    <section className="panel">
      <header className="panel__head">
        <h2>{t('ledger.head')}</h2>
        <span className="panel__meta">
          {count(snapshot.movements.length, 'movement')} ·{' '}
          {snapshot.ledger.ok ? t('ledger.balanced') : t('ledger.unbalanced')}
        </span>
      </header>
      <p className="panel__intro">{t('ledger.intro')}</p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t('col.when')}</th>
              <th scope="col">{t('col.sku')}</th>
              <th scope="col">{t('col.movement')}</th>
              <th scope="col" className="num">
                {t('col.deltaOnHand')}
              </th>
              <th scope="col" className="num">
                {t('col.deltaReserved')}
              </th>
              <th scope="col">{t('col.note')}</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.movements.map((movement) => (
              <tr key={movement.id}>
                <td className="mono nowrap">{formatWhen(movement.at, lang)}</td>
                <td className="mono">{movement.sku}</td>
                <td>
                  <span className={`pill pill--${reasonTone[movement.reason]}`}>{reasonLabel(movement.reason, lang)}</span>
                </td>
                <td className="num mono">
                  <bdi>{formatDelta(movement.deltaOnHand)}</bdi>
                </td>
                <td className="num mono">
                  <bdi>{formatDelta(movement.deltaReserved)}</bdi>
                </td>
                <td className="muted" title={movement.note}>
                  {movementNote(movement, movement.orderId ? references.get(movement.orderId) ?? null : null, lang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
