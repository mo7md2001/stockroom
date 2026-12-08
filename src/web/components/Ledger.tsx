import type { MovementReason } from '../../core/types';
import type { Snapshot } from '../../core/report';
import { formatDelta, formatWhen } from '../format';

const reasonLabel: Record<MovementReason, string> = {
  restock: 'Restock',
  allocation: 'Reserve',
  release: 'Release',
  fulfilment: 'Shipped',
};

const reasonTone: Record<MovementReason, string> = {
  restock: 'ok',
  allocation: 'info',
  release: 'muted',
  fulfilment: 'neutral',
};

export function Ledger({ snapshot }: { snapshot: Snapshot }) {
  return (
    <section className="panel">
      <header className="panel__head">
        <h2>Stock ledger</h2>
        <span className="panel__meta">
          {snapshot.movements.length} movements · {snapshot.ledger.ok ? 'balanced' : 'out of balance'}
        </span>
      </header>
      <p className="panel__intro">
        Append only. Every change to on hand or reserved stock is one row, so any stock number can be traced
        back to the movement that caused it.
      </p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">SKU</th>
              <th scope="col">Movement</th>
              <th scope="col" className="num">
                On hand
              </th>
              <th scope="col" className="num">
                Reserved
              </th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.movements.map((movement) => (
              <tr key={movement.id}>
                <td className="mono nowrap">{formatWhen(movement.at)}</td>
                <td className="mono">{movement.sku}</td>
                <td>
                  <span className={`pill pill--${reasonTone[movement.reason]}`}>
                    {reasonLabel[movement.reason]}
                  </span>
                </td>
                <td className="num mono">{formatDelta(movement.deltaOnHand)}</td>
                <td className="num mono">{formatDelta(movement.deltaReserved)}</td>
                <td className="muted">{movement.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
