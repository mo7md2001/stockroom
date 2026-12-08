import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { systemContext } from '../core/context';
import type { ShopState } from '../core/types';
import { createApp } from './app';
import { createFileStore } from './file-store';

const seedPath = fileURLToPath(new URL('../../data/seed.json', import.meta.url));
const databasePath = process.env.STOCKROOM_DB ?? fileURLToPath(new URL('../../data/db.json', import.meta.url));
const port = Number(process.env.PORT ?? 4000);

const seed = JSON.parse(await readFile(seedPath, 'utf8')) as ShopState;
const store = createFileStore(databasePath, seed);

createApp(store, systemContext()).listen(port, () => {
  console.log(`Stockroom API on http://localhost:${port} (database: ${databasePath})`);
});
