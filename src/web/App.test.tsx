// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { fixedContext } from '../core/context';
import { MUG, NOTEBOOK, shopStateWith } from '../core/fixtures';
import { createOrder } from '../core/inventory';
import { App } from './App';
import { createLocalClient } from './api';
import type { KeyValueStorage } from './api';
import { LANG_STORAGE_KEY, LangProvider } from './i18n';

function memoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function setup() {
  const ctx = fixedContext();
  const base = shopStateWith(
    [
      { ...NOTEBOOK, onHand: 5 },
      { ...MUG, onHand: 2 },
    ],
    ctx,
  );
  const created = createOrder(base, { customer: 'Nour H.', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }] }, ctx);
  const client = createLocalClient(created.state, memoryStorage(), ctx);
  return { client, user: userEvent.setup() };
}

function renderApp(client: ReturnType<typeof setup>['client']) {
  return render(
    <LangProvider>
      <App client={client} />
    </LangProvider>,
  );
}

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('Stockroom app', () => {
  it('shows the open work on the dashboard', async () => {
    const { client } = setup();
    renderApp(client);

    expect((await screen.findByTestId('metric-open-orders')).textContent).toBe('1');
    expect(screen.getByTestId('metric-units-to-pick').textContent).toBe('0');
    expect(screen.getByTestId('metric-low-stock').textContent).toBe('2');
  });

  it('explains the system on the first screen', async () => {
    const { client } = setup();
    renderApp(client);

    expect(await screen.findByText('سيستم مخزون وأوردرات لمتجر صغير')).toBeTruthy();
    expect(screen.getByText('كل قسم بيروح فين')).toBeTruthy();
    expect(screen.getByTestId('tab-ledger').textContent).toContain('الدفتر');
  });

  it('allocates an order and then ships it', async () => {
    const { client, user } = setup();
    renderApp(client);

    await user.click(screen.getByTestId('tab-orders'));
    await user.click(await screen.findByRole('button', { name: 'احجز مخزون للأوردر SO-1001' }));
    const fulfil = await screen.findByRole('button', { name: 'اشحن الأوردر SO-1001' });
    expect(fulfil).toBeTruthy();

    await user.click(fulfil);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'اشحن الأوردر SO-1001' })).toBeNull());

    await user.click(screen.getByTestId('tab-stock'));
    await waitFor(() => expect(screen.getByTestId('on-hand-NB-01').textContent).toBe('3'));
  });

  it('adds stock from the stock tab', async () => {
    const { client, user } = setup();
    renderApp(client);

    await user.click(screen.getByTestId('tab-stock'));
    const input = await screen.findByLabelText('كمية إعادة الطلب للكود NB-01');
    await user.clear(input);
    await user.type(input, '5');
    await user.click(screen.getByRole('button', { name: 'زوّد مخزون الكود NB-01' }));

    await waitFor(() => expect(screen.getByTestId('on-hand-NB-01').textContent).toBe('10'));
  });

  it('creates an order from the dialog', async () => {
    const { client, user } = setup();
    renderApp(client);

    await user.click(await screen.findByRole('button', { name: 'أوردر جديد' }));
    await user.type(await screen.findByLabelText('اسم العميل'), 'Mariam S.');
    await user.click(screen.getByRole('button', { name: 'اعمل الأوردر' }));

    await user.click(screen.getByTestId('tab-orders'));
    expect(await screen.findByText('SO-1002')).toBeTruthy();
    expect(screen.getByText('مريم س.')).toBeTruthy();
  });

  it('writes the ledger in the reader language', async () => {
    const { client, user } = setup();
    renderApp(client);

    await user.click(screen.getByTestId('tab-ledger'));
    expect(await screen.findByText('دفتر المخزون')).toBeTruthy();
    expect(screen.getAllByText('استلام').length).toBeGreaterThan(0);
  });

  it('starts in Arabic with a right to left page', async () => {
    const { client } = setup();
    renderApp(client);

    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(await screen.findByText('الأوردرات')).toBeTruthy();
  });

  it('switches to English, mirrors the page, and remembers the choice', async () => {
    const { client, user } = setup();
    const view = renderApp(client);

    await user.click(await screen.findByTestId('lang-en'));

    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(window.localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
    expect(screen.getByTestId('tab-orders').textContent).toContain('Orders');
    expect(screen.getByTestId('tab-ledger').textContent).toContain('Ledger');

    view.unmount();
    renderApp(client);
    expect(await screen.findByTestId('tab-stock')).toBeTruthy();
    expect(screen.getByTestId('tab-stock').textContent).toContain('Stock');
  });
});
