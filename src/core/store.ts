import { clone } from './clone';
import type { ShopState } from './types';

export interface Store {
  read(): Promise<ShopState>;
  write(state: ShopState): Promise<void>;
}

export function createMemoryStore(seed: ShopState): Store {
  let current = clone(seed);
  return {
    read: async () => clone(current),
    write: async (state) => {
      current = clone(state);
    },
  };
}
