import type { Database } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { PaceDatabase, type SqlDatabase, type SqlValue } from '../../../src/repositories/database';
import { keyValueStore } from './keyValueStore';

const FILE_KEY = 'pace.db';
/** How long writes are gathered before the database file is saved. */
const SAVE_DELAY_MS = 250;

/**
 * [SqlDatabase] for the browser: SQLite compiled to WebAssembly (sql.js), running in memory and
 * saved as a file in IndexedDB shortly after every change (and when the page is hidden). Same
 * schema and SQL as the phone (expo-sqlite) and desktop (node:sqlite) apps, so every repository
 * works unchanged, and so does the app with no connection.
 *
 * Like expo-sqlite, transactions run one at a time.
 */
export class BrowserSqlDatabase implements SqlDatabase {
  private queue: Promise<unknown> = Promise.resolve();
  private inTransaction = false;
  private dirty = false;
  private timer?: ReturnType<typeof setTimeout>;
  private saving: Promise<void> = Promise.resolve();

  constructor(
    private readonly db: Database,
    private readonly persist: (file: Uint8Array) => Promise<void>,
  ) {}

  async execAsync(sql: string) {
    this.db.exec(sql);
    this.changed();
  }

  async runAsync(sql: string, params: SqlValue[] = []) {
    this.db.run(sql, params);
    const changes = this.db.getRowsModified();
    const lastInsertRowId = Number(this.rows<{ id: number }>('SELECT last_insert_rowid() AS id')[0]?.id ?? 0);
    if (changes > 0) this.changed();
    return { lastInsertRowId, changes };
  }

  async getAllAsync<T>(sql: string, params: SqlValue[] = []) {
    return this.rows<T>(sql, params);
  }

  async getFirstAsync<T>(sql: string, params: SqlValue[] = []) {
    return this.rows<T>(sql, params)[0] ?? null;
  }

  withTransactionAsync(task: () => Promise<void>): Promise<void> {
    const run = this.queue.then(async () => {
      this.db.exec('BEGIN');
      this.inTransaction = true;
      try {
        await task();
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      } finally {
        this.inTransaction = false;
      }
      this.changed();
    });
    this.queue = run.catch(() => {});
    return run;
  }

  /** Saves now if anything changed (the page is going away or being hidden). */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    if (!this.dirty || this.inTransaction) return this.saving;
    this.dirty = false;
    // export() closes and reopens SQLite, which resets per-connection settings: turn foreign keys back on.
    const file = this.db.export();
    this.db.exec('PRAGMA foreign_keys = ON');
    this.saving = this.saving
      .catch(() => {}) // an earlier save that failed doesn't stop this one
      .then(() => this.persist(file))
      .catch((e: unknown) => {
        this.dirty = true; // tried again with the next save
        throw e;
      });
    return this.saving;
  }

  private changed() {
    this.dirty = true;
    if (this.inTransaction) return; // saved once it commits
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush().catch(() => {}), SAVE_DELAY_MS);
  }

  private rows<T>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      return rows;
    } finally {
      stmt.free();
    }
  }
}

/**
 * The web app's database, loaded from IndexedDB (or created) and migrated on first use. It is
 * saved when the page is hidden or closed, as well as after each change.
 */
export function browserDatabase(): PaceDatabase {
  return new PaceDatabase(async () => {
    // The SQLite engine (its JavaScript, then its WebAssembly) loads only when the database is first
    // needed, not with the page.
    const [SQL, file] = await Promise.all([
      import('sql.js').then(({ default: initSqlJs }) => initSqlJs({ locateFile: () => wasmUrl })),
      keyValueStore.get<Uint8Array>('files', FILE_KEY),
    ]);
    const db = new BrowserSqlDatabase(new SQL.Database(file), (bytes) => keyValueStore.set('files', FILE_KEY, bytes));
    const flush = () => void db.flush().catch(() => {});
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
    return db;
  });
}
