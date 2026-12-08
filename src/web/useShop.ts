import { useCallback, useEffect, useRef, useState } from 'react';
import type { DomainErrorCode } from '../core/errors';
import { isDomainError } from '../core/errors';
import type { Snapshot } from '../core/report';
import type { ShopClient } from './api';

export interface ShopError {
  message: string;
  code: DomainErrorCode | null;
}

export interface ShopController {
  snapshot: Snapshot | null;
  error: ShopError | null;
  busy: string | null;
  run: (key: string, work: () => Promise<Snapshot>) => Promise<boolean>;
  dismissError: () => void;
}

export function useShop(client: ShopClient): ShopController {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<ShopError | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const run = useCallback(async (key: string, work: () => Promise<Snapshot>): Promise<boolean> => {
    setBusy(key);
    setError(null);
    try {
      const next = await work();
      if (alive.current) {
        setSnapshot(next);
      }
      return true;
    } catch (cause) {
      if (alive.current) {
        setError({
          message: cause instanceof Error ? cause.message : '',
          code: isDomainError(cause) ? cause.code : null,
        });
      }
      return false;
    } finally {
      if (alive.current) {
        setBusy(null);
      }
    }
  }, []);

  useEffect(() => {
    void run('load', () => client.load());
  }, [client, run]);

  const dismissError = useCallback(() => setError(null), []);

  return { snapshot, error, busy, run, dismissError };
}
