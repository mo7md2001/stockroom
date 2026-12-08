import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { clone } from '../core/clone';
import type { Store } from '../core/store';
import type { ShopState } from '../core/types';

/**
 * JSON file store. Writes go to a temporary file and are renamed into place, so a
 * crash mid-write cannot leave a half written database behind.
 */
export function createFileStore(filePath: string, seed: ShopState): Store {
  async function persist(state: ShopState): Promise<void> {
    await mkdir(dirname(filePath), { recursive: true });
    const temporary = `${filePath}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
    await rename(temporary, filePath);
  }

  return {
    async read() {
      try {
        return JSON.parse(await readFile(filePath, 'utf8')) as ShopState;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
        await persist(seed);
        return clone(seed);
      }
    },
    async write(state) {
      await persist(state);
    },
  };
}
