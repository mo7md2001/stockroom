import { useEffect, useMemo, useState } from 'react';
import type { NewOrderInput } from '../core/types';
import { createClient } from './api';
import type { ShopClient } from './api';
import { Ledger } from './components/Ledger';
import { NewOrderDialog } from './components/NewOrderDialog';
import { Orders } from './components/Orders';
import { Overview } from './components/Overview';
import { Stock } from './components/Stock';
import { LANGS, useLang } from './i18n';
import type { Lang } from './i18n';
import { useShop } from './useShop';

const TABS = ['overview', 'orders', 'stock', 'ledger'] as const;

type TabId = (typeof TABS)[number];

function readTab(): TabId {
  const hash = window.location.hash.replace('#', '');
  return TABS.find((id) => id === hash) ?? 'overview';
}

function LanguageSwitch() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="lang" role="group" aria-label={t('app.langLabel')}>
      {LANGS.map((option: Lang) => (
        <button
          key={option}
          type="button"
          className={`lang__btn${lang === option ? ' lang__btn--active' : ''}`}
          aria-pressed={lang === option}
          data-testid={`lang-${option}`}
          onClick={() => setLang(option)}
        >
          {option === 'ar' ? t('app.langAr') : t('app.langEn')}
        </button>
      ))}
    </div>
  );
}

export function App({ client }: { client?: ShopClient }) {
  const { t } = useLang();
  const shopClient = useMemo(() => client ?? createClient(), [client]);
  const { snapshot, error, busy, run, dismissError } = useShop(shopClient);
  const [tab, setTab] = useState<TabId>(readTab);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    const onHash = () => setTab(readTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: TabId) => {
    window.location.hash = `#${id}`;
    setTab(id);
  };

  const createOrder = (input: NewOrderInput) => run('create', () => shopClient.placeOrder(input));

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true" />
            <span className="brand__name">{t('app.brandName')}</span>
            <span className="brand__tag">{t('app.brandTag')}</span>
          </div>
          <nav className="tabs" aria-label={t('nav.label')}>
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                className={`tab${tab === id ? ' tab--active' : ''}`}
                aria-current={tab === id ? 'page' : undefined}
                data-testid={`tab-${id}`}
                title={t(`nav.hint.${id}`)}
                onClick={() => go(id)}
              >
                {t(`nav.${id}`)}
                {id === 'orders' && snapshot && snapshot.metrics.openOrders > 0 && (
                  <span className="tab__count">{snapshot.metrics.openOrders}</span>
                )}
                {id === 'stock' && snapshot && snapshot.metrics.lowStockCount > 0 && (
                  <span className="tab__count tab__count--warn">{snapshot.metrics.lowStockCount}</span>
                )}
              </button>
            ))}
          </nav>
          <LanguageSwitch />
        </div>
      </header>

      <main className="main">
        <div className="page-head">
          <div className="page-head__text">
            <p className="eyebrow">{t('app.brandName')}</p>
            <h1>{t(`head.${tab}.title`)}</h1>
            <p className="page-head__sub">{t(`head.${tab}.sub`)}</p>
          </div>
          <div className="page-head__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => setDialogOpen(true)}
              disabled={!snapshot}
            >
              {t('app.newOrder')}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void run('reset', () => shopClient.reset())}
              disabled={busy !== null}
            >
              {t('app.reset')}
            </button>
          </div>
        </div>

        {error && (
          <div className="banner" role="alert">
            <span>{error.code ? t(`error.${error.code}`) : error.message || t('app.errorFallback')}</span>
            <button type="button" className="btn btn--small btn--quiet" onClick={dismissError}>
              {t('app.dismiss')}
            </button>
          </div>
        )}

        {!snapshot && !error && <p className="empty">{t('app.loading')}</p>}

        {snapshot && tab === 'overview' && (
          <Overview
            snapshot={snapshot}
            busy={busy}
            onRestock={(sku, quantity) => void run(`restock:${sku}`, () => shopClient.restock(sku, quantity))}
            onNavigate={go}
          />
        )}
        {snapshot && tab === 'orders' && (
          <Orders
            snapshot={snapshot}
            busy={busy}
            onAllocate={(orderId) => void run(`allocate:${orderId}`, () => shopClient.allocate(orderId))}
            onFulfil={(orderId) => void run(`fulfil:${orderId}`, () => shopClient.fulfil(orderId))}
            onCancel={(orderId) => void run(`cancel:${orderId}`, () => shopClient.cancel(orderId))}
          />
        )}
        {snapshot && tab === 'stock' && (
          <Stock
            snapshot={snapshot}
            busy={busy}
            onRestock={(sku, quantity) => void run(`restock:${sku}`, () => shopClient.restock(sku, quantity))}
          />
        )}
        {snapshot && tab === 'ledger' && <Ledger snapshot={snapshot} />}

        {dialogOpen && snapshot && (
          <NewOrderDialog
            products={snapshot.products}
            busy={busy !== null}
            onClose={() => setDialogOpen(false)}
            onCreate={createOrder}
          />
        )}

        <footer className="foot">
          <p>{t('foot.demo')}</p>
          <p>
            <a href="https://github.com/mo7md2001/stockroom">{t('foot.source')}</a> · {t('foot.stack')}
          </p>
        </footer>
      </main>
    </div>
  );
}
