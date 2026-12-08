import { useState } from 'react';
import type { ProductView } from '../../core/report';
import type { NewOrderInput } from '../../core/types';

interface LineDraft {
  sku: string;
  quantity: string;
}

interface NewOrderDialogProps {
  products: ProductView[];
  busy: boolean;
  onClose: () => void;
  onCreate: (input: NewOrderInput) => Promise<boolean>;
}

export function NewOrderDialog({ products, busy, onClose, onCreate }: NewOrderDialogProps) {
  const firstSku = products[0]?.sku ?? '';
  const [customer, setCustomer] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([{ sku: firstSku, quantity: '1' }]);
  const [problem, setProblem] = useState<string | null>(null);

  function updateLine(index: number, patch: Partial<LineDraft>) {
    setLines((current) => current.map((line, position) => (position === index ? { ...line, ...patch } : line)));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (customer.trim().length === 0) {
      setProblem('Add a customer name.');
      return;
    }
    const parsed = lines.map((line) => ({ sku: line.sku, quantity: Number(line.quantity) }));
    if (parsed.some((line) => !Number.isSafeInteger(line.quantity) || line.quantity <= 0)) {
      setProblem('Every line needs a whole quantity above zero.');
      return;
    }
    if (new Set(parsed.map((line) => line.sku)).size !== parsed.length) {
      setProblem('Each product can appear only once. Change the quantity instead.');
      return;
    }
    setProblem(null);
    const ok = await onCreate({ customer: customer.trim(), lines: parsed });
    if (ok) {
      onClose();
    }
  }

  return (
    <div className="overlay" role="presentation" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-order-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="dialog__head">
          <h2 id="new-order-title">New order</h2>
          <button type="button" className="btn btn--quiet btn--small" onClick={onClose} aria-label="Close">
            Close
          </button>
        </header>

        <form className="dialog__body" onSubmit={submit}>
          <label className="field">
            <span className="field__label">Customer</span>
            <input
              className="input"
              value={customer}
              autoFocus
              aria-label="Customer name"
              placeholder="Who is the order for?"
              onChange={(event) => setCustomer(event.target.value)}
            />
          </label>

          <div className="field">
            <span className="field__label">Lines</span>
            {lines.map((line, index) => (
              <div className="line-row" key={index}>
                <select
                  className="input"
                  value={line.sku}
                  aria-label={`Product for line ${index + 1}`}
                  onChange={(event) => updateLine(index, { sku: event.target.value })}
                >
                  {products.map((product) => (
                    <option key={product.sku} value={product.sku}>
                      {product.sku} · {product.name} ({product.available} free)
                    </option>
                  ))}
                </select>
                <input
                  className="input input--qty"
                  inputMode="numeric"
                  value={line.quantity}
                  aria-label={`Quantity for line ${index + 1}`}
                  onChange={(event) => updateLine(index, { quantity: event.target.value })}
                />
                <button
                  type="button"
                  className="btn btn--quiet btn--small"
                  aria-label={`Remove line ${index + 1}`}
                  disabled={lines.length === 1}
                  onClick={() => setLines((current) => current.filter((_, position) => position !== index))}
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn--small"
              onClick={() => setLines((current) => [...current, { sku: firstSku, quantity: '1' }])}
            >
              Add line
            </button>
          </div>

          {problem && (
            <p className="dialog__problem" role="alert">
              {problem}
            </p>
          )}

          <footer className="dialog__foot">
            <p className="muted">The order starts as pending. Allocate it to reserve stock.</p>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              Create order
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
