import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { DomainContext } from '../core/context';
import { DomainError, isDomainError } from '../core/errors';
import {
  allocateOrder,
  cancelOrder,
  createOrder,
  fulfilOrder,
  restockProduct,
} from '../core/inventory';
import { buildSnapshot, toOrderView, toProductView } from '../core/report';
import type { Store } from '../core/store';
import type { ShopState } from '../core/types';

const newOrderSchema = z.object({
  customer: z.string().trim().min(1, 'A customer name is required.').max(120),
  lines: z
    .array(
      z.object({
        sku: z.string().min(1),
        quantity: z.number().int().positive('Quantity must be a whole number above zero.'),
      }),
    )
    .min(1, 'An order needs at least one line.')
    .max(50),
});

const restockSchema = z.object({
  quantity: z.number().int().positive('Restock quantity must be a whole number above zero.'),
});

/** Serialises mutations so two clicks cannot both read the same state. */
function createLock() {
  let tail: Promise<unknown> = Promise.resolve();
  return function withLock<T>(work: () => Promise<T>): Promise<T> {
    const run = tail.then(work, work);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}

export function createApp(store: Store, ctx: DomainContext) {
  const app = express();
  const withLock = createLock();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  const snapshot = async () => buildSnapshot(await store.read());

  async function mutate<T extends { state: ShopState }>(change: (state: ShopState) => T): Promise<T> {
    return withLock(async () => {
      const state = await store.read();
      const result = change(state);
      await store.write(result.state);
      return result;
    });
  }

  const handle = (run: (req: Request, res: Response) => Promise<void>) => {
    return (req: Request, res: Response, next: NextFunction) => {
      run(req, res).catch(next);
    };
  };

  app.get(
    '/api/health',
    handle(async (_req, res) => {
      const current = await snapshot();
      res.json({ ok: current.ledger.ok, generatedAt: current.generatedAt });
    }),
  );

  app.get(
    '/api/state',
    handle(async (_req, res) => {
      res.json(await snapshot());
    }),
  );

  app.post(
    '/api/orders',
    handle(async (req, res) => {
      const parsed = newOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new DomainError('invalid_input', parsed.error.issues[0]?.message ?? 'Invalid order.');
      }
      const result = await mutate((state) => createOrder(state, parsed.data, ctx));
      res.status(201).json({ snapshot: buildSnapshot(result.state), order: toOrderView(result.order) });
    }),
  );

  app.post(
    '/api/orders/:id/allocate',
    handle(async (req, res) => {
      const result = await mutate((state) => allocateOrder(state, req.params.id, ctx));
      res.json({
        snapshot: buildSnapshot(result.state),
        order: toOrderView(result.order),
        shortfalls: result.shortfalls,
      });
    }),
  );

  app.post(
    '/api/orders/:id/fulfil',
    handle(async (req, res) => {
      const result = await mutate((state) => fulfilOrder(state, req.params.id, ctx));
      res.json({ snapshot: buildSnapshot(result.state), order: toOrderView(result.order) });
    }),
  );

  app.post(
    '/api/orders/:id/cancel',
    handle(async (req, res) => {
      const result = await mutate((state) => cancelOrder(state, req.params.id, ctx));
      res.json({ snapshot: buildSnapshot(result.state), order: toOrderView(result.order) });
    }),
  );

  app.post(
    '/api/products/:sku/restock',
    handle(async (req, res) => {
      const parsed = restockSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new DomainError('invalid_quantity', parsed.error.issues[0]?.message ?? 'Invalid quantity.');
      }
      const result = await mutate((state) => restockProduct(state, req.params.sku, parsed.data.quantity, ctx));
      res.json({ snapshot: buildSnapshot(result.state), product: toProductView(result.product) });
    }),
  );

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'not_found', message: 'No such endpoint.' } });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (isDomainError(error)) {
      const status = error.code === 'order_not_found' || error.code === 'product_not_found' ? 404 : 400;
      res.status(status).json({ error: { code: error.code, message: error.message } });
      return;
    }
    console.error('Unhandled API error', error);
    res.status(500).json({ error: { code: 'internal_error', message: 'Something went wrong on the server.' } });
  });

  return app;
}
