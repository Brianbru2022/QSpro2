import { compressToUTF16, decompressFromUTF16 } from 'lz-string';
import type Database from '@tauri-apps/plugin-sql';
import type { ItemLibrary, Project, TradePackage } from '../types';

const STORAGE_VERSION = 11;
const DB_PATH = 'sqlite:qs-pro.db';
const STATE_BLOB_KEY = 'workspace';
const SESSION_STATE_KEY = 'session_state';
const PERSISTED_KEYS = {
  projects: `qs-pro-projects-v${STORAGE_VERSION}`,
  libraries: `qs-pro-libraries-v${STORAGE_VERSION}`,
  trades: `qs-pro-trades-v${STORAGE_VERSION}`,
};
const PREVIOUS_KEYS = {
  projects: `qs-pro-projects-v${STORAGE_VERSION - 1}`,
  libraries: `qs-pro-libraries-v${STORAGE_VERSION - 1}`,
  trades: `qs-pro-trades-v${STORAGE_VERSION - 1}`,
};
const STATE_ROW_KEYS = ['projects', 'libraries', 'trades'] as const;
const ENTITY_TABLES = {
  projects: 'projects_state',
  libraries: 'libraries_state',
  trades: 'trades_state',
} as const;

type StateRowKey = typeof STATE_ROW_KEYS[number];

export type PersistenceBackend = 'sqlite' | 'localStorage';

export interface PersistedAppState {
  projects: Project[];
  libraries: ItemLibrary[];
  trades: TradePackage[];
  backend: PersistenceBackend;
  migratedFromLocalStorage: boolean;
}

export interface PersistedSessionState {
  lastProjectId: string | null;
  lastBillId: string | null;
  wasOpen: boolean;
  updatedAt: string;
}

interface StateRow {
  key: StateRowKey;
  value: string;
}

interface MetaRow {
  value: string;
}

interface EntityRow {
  id: string;
  position: number;
  value: string;
}

interface PersistableState {
  projects: Project[];
  libraries: ItemLibrary[];
  trades: TradePackage[];
}

interface PersistStateOptions {
  changedKeys?: StateRowKey[];
}

type PersistableEntity = Project | ItemLibrary | TradePackage;

let databasePromise: Promise<Database | null> | null = null;
let databaseInstance: Database | null = null;
let sqliteWriteQueue: Promise<void> = Promise.resolve();

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseStoredJson<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const decompressed = decompressFromUTF16(raw);
    if (typeof decompressed === 'string' && decompressed.trim()) {
      return JSON.parse(decompressed) as T;
    }
    throw new Error('Stored data could not be parsed');
  }
}

function hasLocalStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readLocalStorageItem(key: string) {
  if (!hasLocalStorage()) return null;
  return window.localStorage.getItem(key);
}

function writeLocalStorageItem(key: string, value: unknown) {
  if (!hasLocalStorage()) return;
  window.localStorage.setItem(key, compressToUTF16(JSON.stringify(value)));
}

function readWithMigration<T>(currentKey: string, previousKey: string, parse: (s: string) => T): T | null {
  try {
    const current = readLocalStorageItem(currentKey);
    if (current) return parse(current);

    const previous = readLocalStorageItem(previousKey);
    if (previous) {
      const data = parse(previous);
      writeLocalStorageItem(currentKey, data);
      return data;
    }
  } catch (error) {
    console.warn('Storage read/migrate failed', error);
  }

  return null;
}

function readLegacyLocalState(): PersistableState {
  return {
    projects: readWithMigration(PERSISTED_KEYS.projects, PREVIOUS_KEYS.projects, (s) => parseStoredJson<Project[]>(s)) ?? [],
    libraries: readWithMigration(PERSISTED_KEYS.libraries, PREVIOUS_KEYS.libraries, (s) => parseStoredJson<ItemLibrary[]>(s)) ?? [],
    trades: readWithMigration(PERSISTED_KEYS.trades, PREVIOUS_KEYS.trades, (s) => parseStoredJson<TradePackage[]>(s)) ?? [],
  };
}

function hasMeaningfulState(state: PersistableState) {
  return state.projects.length > 0 || state.libraries.length > 0 || state.trades.length > 0;
}

function emptyState(): PersistableState {
  return { projects: [], libraries: [], trades: [] };
}

function rowsToState(rows: StateRow[]): PersistableState {
  const state = emptyState();

  for (const row of rows) {
    if (row.key === 'projects') {
      state.projects = JSON.parse(row.value) as Project[];
    } else if (row.key === 'libraries') {
      state.libraries = JSON.parse(row.value) as ItemLibrary[];
    } else if (row.key === 'trades') {
      state.trades = JSON.parse(row.value) as TradePackage[];
    }
  }

  return state;
}

async function ensureSchema(db: Database) {
  await db.execute('PRAGMA journal_mode = WAL');
  await db.execute('PRAGMA synchronous = NORMAL');
  await db.execute('PRAGMA foreign_keys = ON');
  await db.execute('PRAGMA busy_timeout = 15000');
  await db.execute(
    `CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS projects_state (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS libraries_state (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS trades_state (
      id TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`
  );
}

async function getDatabase(): Promise<Database | null> {
  if (databaseInstance) return databaseInstance;

  if (!databasePromise) {
    databasePromise = (async () => {
      try {
        const { default: Database } = await import('@tauri-apps/plugin-sql');
        const db = await Database.load(DB_PATH);
        await ensureSchema(db);
        databaseInstance = db;
        return db;
      } catch (error) {
        console.warn('SQLite unavailable, falling back to localStorage', error);
        databasePromise = null;
        return null;
      }
    })();
  }

  return databasePromise;
}

async function readEntityTable<T extends PersistableEntity>(db: Database, table: string): Promise<T[]> {
  const rows = await db.select<EntityRow[]>(
    `SELECT id, position, value FROM ${table} ORDER BY position ASC, updated_at ASC`
  );
  return rows.map((row) => JSON.parse(row.value) as T);
}

async function writeEntityTable<T extends PersistableEntity>(db: Database, table: string, entities: T[]) {
  const updatedAt = new Date().toISOString();
  await db.execute('BEGIN TRANSACTION');

  try {
    for (let index = 0; index < entities.length; index += 1) {
      const entity = entities[index];
      await db.execute(
        `INSERT INTO ${table} (id, position, value, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           position = excluded.position,
           value = excluded.value,
           updated_at = excluded.updated_at`,
        [entity.id, index, JSON.stringify(entity), updatedAt]
      );
    }

    if (entities.length === 0) {
      await db.execute(`DELETE FROM ${table}`);
    } else {
      const placeholders = entities.map(() => '?').join(', ');
      await db.execute(
        `DELETE FROM ${table} WHERE id NOT IN (${placeholders})`,
        entities.map((entity) => entity.id)
      );
    }

    await db.execute('COMMIT');
  } catch (error) {
    await db.execute('ROLLBACK');
    throw error;
  }
}

function queueSqliteMutation<T>(operation: () => Promise<T>): Promise<T> {
  const nextOperation = sqliteWriteQueue
    .catch(() => undefined)
    .then(operation);

  sqliteWriteQueue = nextOperation.then(
    () => undefined,
    () => undefined
  );

  return nextOperation;
}

async function writeMetaRow(db: Database, key: string, value: unknown) {
  const updatedAt = new Date().toISOString();
  await db.execute(
    'INSERT INTO app_meta (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    [key, JSON.stringify(value), updatedAt]
  );
}

async function readMetaRow<T>(db: Database, key: string): Promise<T | null> {
  const rows = await db.select<MetaRow[]>('SELECT value FROM app_meta WHERE key = ? LIMIT 1', [key]);
  if (rows.length === 0) return null;
  return JSON.parse(rows[0].value) as T;
}

async function hydrateEntityTablesIfNeeded(db: Database): Promise<PersistableState | null> {
  const existingProjects = await db.select<Array<{ count: number }>>('SELECT COUNT(*) AS count FROM projects_state');
  const existingLibraries = await db.select<Array<{ count: number }>>('SELECT COUNT(*) AS count FROM libraries_state');
  const existingTrades = await db.select<Array<{ count: number }>>('SELECT COUNT(*) AS count FROM trades_state');
  const hasEntityRows =
    (existingProjects[0]?.count || 0) > 0 ||
    (existingLibraries[0]?.count || 0) > 0 ||
    (existingTrades[0]?.count || 0) > 0;

  if (hasEntityRows) return null;

  const legacyRows = await db.select<StateRow[]>(
    'SELECT key, value FROM app_state WHERE key IN (?, ?, ?)',
    [...STATE_ROW_KEYS]
  );
  if (legacyRows.length > 0) {
    const state = rowsToState(legacyRows);
    await writeEntityTable(db, ENTITY_TABLES.projects, state.projects);
    await writeEntityTable(db, ENTITY_TABLES.libraries, state.libraries);
    await writeEntityTable(db, ENTITY_TABLES.trades, state.trades);
    return state;
  }

  const blobRows = await db.select<Array<{ value: string }>>(
    'SELECT value FROM app_state WHERE key = ? LIMIT 1',
    [STATE_BLOB_KEY]
  );
  if (blobRows.length > 0) {
    const state = JSON.parse(blobRows[0].value) as PersistableState;
    await writeEntityTable(db, ENTITY_TABLES.projects, state.projects);
    await writeEntityTable(db, ENTITY_TABLES.libraries, state.libraries);
    await writeEntityTable(db, ENTITY_TABLES.trades, state.trades);
    return state;
  }

  const localState = readLegacyLocalState();
  if (hasMeaningfulState(localState)) {
    await writeEntityTable(db, ENTITY_TABLES.projects, localState.projects);
    await writeEntityTable(db, ENTITY_TABLES.libraries, localState.libraries);
    await writeEntityTable(db, ENTITY_TABLES.trades, localState.trades);
    return localState;
  }

  return null;
}

async function queueSqliteWrite(db: Database, state: PersistableState, changedKeys: StateRowKey[]) {
  await queueSqliteMutation(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        for (const key of changedKeys) {
          if (key === 'projects') {
            await writeEntityTable(db, ENTITY_TABLES.projects, state.projects);
          } else if (key === 'libraries') {
            await writeEntityTable(db, ENTITY_TABLES.libraries, state.libraries);
          } else if (key === 'trades') {
            await writeEntityTable(db, ENTITY_TABLES.trades, state.trades);
          }
        }
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
        const isRetryableLock = message.includes('locked') || message.includes('busy');
        if (!isRetryableLock || attempt === 2) {
          throw error;
        }
        await wait(250 * (attempt + 1));
      }
    }
  });
}

export async function loadPersistedAppState(): Promise<PersistedAppState> {
  const db = await getDatabase();

  if (!db) {
    const localState = readLegacyLocalState();
    return { ...localState, backend: 'localStorage', migratedFromLocalStorage: false };
  }

  try {
    const migratedState = await hydrateEntityTablesIfNeeded(db);
    if (migratedState) {
      return {
        ...migratedState,
        backend: 'sqlite',
        migratedFromLocalStorage: !(
          migratedState.projects.length === 0 &&
          migratedState.libraries.length === 0 &&
          migratedState.trades.length === 0
        ),
      };
    }

    const [projects, libraries, trades] = await Promise.all([
      readEntityTable<Project>(db, ENTITY_TABLES.projects),
      readEntityTable<ItemLibrary>(db, ENTITY_TABLES.libraries),
      readEntityTable<TradePackage>(db, ENTITY_TABLES.trades),
    ]);

    return {
      projects,
      libraries,
      trades,
      backend: 'sqlite',
      migratedFromLocalStorage: false,
    };
  } catch (error) {
    console.warn('SQLite read failed, using localStorage fallback', error);
    const localState = readLegacyLocalState();
    return { ...localState, backend: 'localStorage', migratedFromLocalStorage: false };
  }
}

export async function persistAppState(state: PersistableState, options: PersistStateOptions = {}): Promise<PersistenceBackend> {
  const db = await getDatabase();
  const changedKeys = options.changedKeys?.length ? options.changedKeys : [...STATE_ROW_KEYS];

  if (db) {
    try {
      await queueSqliteWrite(db, state, changedKeys);
      return 'sqlite';
    } catch (error) {
      console.warn('SQLite write failed, using localStorage fallback', error);
    }
  }

  for (const key of changedKeys) {
    if (key === 'projects') writeLocalStorageItem(PERSISTED_KEYS.projects, state.projects);
    if (key === 'libraries') writeLocalStorageItem(PERSISTED_KEYS.libraries, state.libraries);
    if (key === 'trades') writeLocalStorageItem(PERSISTED_KEYS.trades, state.trades);
  }
  return 'localStorage';
}

export async function loadPersistedSessionState(): Promise<PersistedSessionState | null> {
  const db = await getDatabase();
  if (!db) return null;

  try {
    return await readMetaRow<PersistedSessionState>(db, SESSION_STATE_KEY);
  } catch (error) {
    console.warn('Session metadata read failed', error);
    return null;
  }
}

export async function persistSessionState(state: PersistedSessionState): Promise<void> {
  const db = await getDatabase();
  if (!db) return;

  try {
    await queueSqliteMutation(() => writeMetaRow(db, SESSION_STATE_KEY, state));
  } catch (error) {
    console.warn('Session metadata write failed', error);
  }
}
