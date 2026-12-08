import { useState } from 'react';
import type { ProductView } from '../../core/report';
import type { NewOrderInput } from '../../core/types';
import { productName } from '../catalogue';
import { useLang } from '../i18n';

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
  const { lang, t } = useLang();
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
      setProblem(t('problem.customer'));
      return;
    }
    const parsed = lines.map((line) => ({ sku: line.sku, quantity: Number(line.quantity) }));
    if (parsed.some((line) => !Number.isSafeInteger(line.quantity) || line.quantity <= 0)) {
      setProblem(t('problem.qty'));
      return;
    }
    if (new Set(parsed.map((line) => line.sku)).size !== parsed.length) {
      setProblem(t('problem.duplicate'));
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
          <h2 id="new-order-title">{t('dialog.new')}</h2>
          <button type="button" className="btn btn--quiet btn--small" onClick={onClose} aria-label={t('dialog.close')}>
            {t('dialog.close')}
          </button>
        </header>

        <form className="dialog__body" onSubmit={submit}>
          <label className="field">
            <span className="field__label">{t('field.customer')}</span>
            <input
              className="input"
              value={customer}
              autoFocus
              aria-label={t('field.customerAria')}
              placeholder={t('field.customerPlaceholder')}
              onChange={(event) => setCustomer(event.target.value)}
            />
          </label>

          <div className="field">
            <span className="field__label">{t('field.lines')}</span>
            {lines.map((line, index) => (
              <div className="line-row" key={index}>
                <select
                  className="input"
                  value={line.sku}
                  aria-label={t('line.productAria', { n: index + 1 })}
                  onChange={(event) => updateLine(index, { sku: event.target.value })}
                >
                  {products.map((product) => (
                    <option key={product.sku} value={product.sku}>
                      {t('option.product', {
                        sku: product.sku,
                        name: productName(product, lang),
                        n: product.available,
                      })}
                    </option>
                  ))}
                </select>
                <input
                  className="input input--qty"
                  inputMode="numeric"
                  value={line.quantity}
                  aria-label={t('line.qtyAria', { n: index + 1 })}
                  onChange={(event) => updateLine(index, { quantity: event.target.value })}
                />
                <button
                  type="button"
                  className="btn btn--quiet btn--small"
                  aria-label={t('line.removeAria', { n: index + 1 })}
                  disabled={lines.length === 1}
                  onClick={() => setLines((current) => current.filter((_, position) => position !== index))}
                >
                  {t('line.remove')}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn--small"
              onClick={() => setLines((current) => [...current, { sku: firstSku, quantity: '1' }])}
            >
              {t('line.add')}
            </button>
          </div>

          {problem && (
            <p className="dialog__problem" role="alert">
              {problem}
            </p>
          )}

          <footer className="dialog__foot">
            <p className="muted">{t('dialog.foot')}</p>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {t('action.create')}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
