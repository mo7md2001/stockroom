export interface Clock {
  now(): string;
}

export interface IdFactory {
  next(prefix: string): string;
}

export interface DomainContext {
  clock: Clock;
  ids: IdFactory;
}

export function systemContext(): DomainContext {
  return {
    clock: { now: () => new Date().toISOString() },
    ids: {
      next: (prefix) => `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
    },
  };
}

/**
 * Deterministic context for tests and for generating the sample data set:
 * ids are sequential and the clock advances a fixed step on every read.
 */
export function fixedContext(startIso = '2026-12-01T09:00:00.000Z', stepSeconds = 90, tag = 'a'): DomainContext {
  const start = Date.parse(startIso);
  let ticks = 0;
  let ids = 0;
  return {
    clock: {
      now: () => new Date(start + ticks++ * stepSeconds * 1000).toISOString(),
    },
    ids: {
      next: (prefix) => `${prefix}_${tag}${String(++ids).padStart(4, '0')}`,
    },
  };
}
