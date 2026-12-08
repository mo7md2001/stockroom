// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fixedContext } from '../core/context';
import { MUG, NOTEBOOK, shopStateWith } from '../core/fixtures';
import { createOrder } from '../core/inventory';
import { App } from './App';
import { createLocalClient } from './api';
import type { KeyValueStorage } from './api';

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

describe('Stockroom app', () => {
  it('shows the open work on the dashboard', async () => {
    const { client } = setup();
    render(<App client={client} />);

    expect((await screen.findByTestId('metric-open-orders')).textContent).toBe('1');
    expect(screen.getByTestId('metric-units-to-pick').textContent).toBe('0');
    expect(screen.getByTestId('metric-low-stock').textContent).toBe('2');
  });

  it('allocates an order and then ships it', async () => {
    const { client, user } = setup();
    render(<App client={client} />);

    await user.click(screen.getByRole('button', { name: /^Orders/ }));
    await user.click(await screen.findByRole('button', { name: 'Allocate stock for SO-1001' }));
    const fulfil = await screen.findByRole('button', { name: 'Fulfil SO-1001' });
    expect(fulfil).toBeTruthy();

    await user.click(fulfil);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Fulfil SO-1001' })).toBeNull());

    await user.click(screen.getByRole('button', { name: /^Stock/ }));
    await waitFor(() => expect(screen.getByTestId('on-hand-NB-01').textContent).toBe('3'));
  });

  it('adds stock from the stock tab', async () => {
    const { client, user } = setup();
    render(<App client={client} />);

    await user.click(screen.getByRole('button', { name: /^Stock/ }));
    const input = await screen.findByLabelText('Restock quantity for NB-01');
    await user.clear(input);
    await user.type(input, '5');
    await user.click(screen.getByRole('button', { name: 'Add stock for NB-01' }));

    await waitFor(() => expect(screen.getByTestId('on-hand-NB-01').textContent).toBe('10'));
  });

  it('creates an order from the dialog', async () => {
    const { client, user } = setup();
    render(<App client={client} />);

    await user.click(await screen.findByRole('button', { name: 'New order' }));
    await user.type(await screen.findByLabelText('Customer name'), 'Mariam S.');
    await user.click(screen.getByRole('button', { name: 'Create order' }));

    await user.click(screen.getByRole('button', { name: /^Orders/ }));
    expect(await screen.findByText('SO-1002')).toBeTruthy();
    expect(screen.getByText('Mariam S.')).toBeTruthy();
  });
});
