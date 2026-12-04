import type { EncodedKey, Key, KeyPath, Range } from "./indexeddb-keys.ts";
import { sorted, withResolvers } from "./builtins.ts";
import { structuredCloneShim } from "./clone.ts";
import {
  DOMExceptionShim,
  EventShim,
  EventTargetShim,
  hasListenerFailed,
  setEventParent,
} from "./events.ts";
import {
  canInject,
  compareKeys,
  decodeKey,
  encodeKey,
  evaluate,
  extractKeys,
  failure,
  IDBKeyRangeShim,
  inject,
  requireKey,
  toKeyPath,
  toRange,
} from "./indexeddb-keys.ts";
import { platformObject } from "./platform.ts";
import { deserialize, serialize } from "./serialize.ts";

type SQLValue = null | number | string | Uint8Array<ArrayBuffer>;
export type NativeIndexedDB = (
  sql: string,
  parameters: Array<SQLValue>,
) => Array<Array<SQLValue>>;

type IndexSchema = {
  id: number;
  name: string;
  keyPath: KeyPath;
  isUnique: boolean;
  isMultiEntry: boolean;
};
type StoreSchema = {
  id: number;
  name: string;
  keyPath: KeyPath | null;
  autoIncrement: boolean;
  indexes: Map<string, IndexSchema>;
};
type Mode = "readonly" | "readwrite" | "versionchange";
type Direction = "next" | "nextunique" | "prev" | "prevunique";
type Job = { start: () => void };

const construct = Symbol("construct");
const maxGenerated = 2 ** 53;

function fail(name: string, message: string): DOMExceptionShim {
  return new DOMExceptionShim(message, name);
}

function illegal(token: unknown): void {
  if (token !== construct) throw new TypeError("Illegal constructor");
}

const later: (callback: () => void) => void =
  typeof setImmediate === "function"
    ? (callback) => void setImmediate(callback)
    : (callback) => void setTimeout(callback, 0);

async function nextTask(): Promise<void> {
  return new Promise((resolve) => later(resolve));
}

function copyPath(path: KeyPath | null): KeyPath | null {
  return Array.isArray(path) ? [...path] : path;
}

function copyStores(
  stores: Map<string, StoreSchema>,
): Map<string, StoreSchema> {
  return new Map(
    [...stores].map(([name, store]) => [
      name,
      {
        ...store,
        indexes: new Map(
          [...store.indexes].map(([key, index]) => [key, { ...index }]),
        ),
      },
    ]),
  );
}

function bounds(
  column: string,
  range: Range,
  parameters: Array<SQLValue>,
): string {
  let sql = "";
  if (range.lower != null) {
    sql += ` AND ${column} ${range.lowerOpen ? ">" : ">="} ?`;
    parameters.push(range.lower);
  }
  if (range.upper != null) {
    sql += ` AND ${column} ${range.upperOpen ? "<" : "<="} ?`;
    parameters.push(range.upper);
  }
  return sql;
}

function blob(value: SQLValue | undefined): EncodedKey {
  return value as EncodedKey;
}

function limit(count: unknown): number {
  if (count === undefined) return -1;
  const number = Math.trunc(Number(count));
  if (!Number.isFinite(number) || number < 0 || number > 0xff_ff_ff_ff)
    throw new TypeError("The count is out of range.");
  return number === 0 ? -1 : number;
}

const schema = [
  "PRAGMA foreign_keys = ON",
  "CREATE TABLE IF NOT EXISTS databases (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, version INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS stores (id INTEGER PRIMARY KEY, database INTEGER NOT NULL REFERENCES databases (id) ON DELETE CASCADE, name TEXT NOT NULL, keyPath TEXT, generated INTEGER NOT NULL, generator INTEGER NOT NULL DEFAULT 1, UNIQUE (database, name))",
  "CREATE TABLE IF NOT EXISTS indexes (id INTEGER PRIMARY KEY, store INTEGER NOT NULL REFERENCES stores (id) ON DELETE CASCADE, name TEXT NOT NULL, keyPath TEXT NOT NULL, isUnique INTEGER NOT NULL, multiEntry INTEGER NOT NULL, UNIQUE (store, name))",
  "CREATE TABLE IF NOT EXISTS records (store INTEGER NOT NULL REFERENCES stores (id) ON DELETE CASCADE, key BLOB NOT NULL, value BLOB NOT NULL, PRIMARY KEY (store, key)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS entries (idx INTEGER NOT NULL REFERENCES indexes (id) ON DELETE CASCADE, key BLOB NOT NULL, primaryKey BLOB NOT NULL, PRIMARY KEY (idx, key, primaryKey)) WITHOUT ROWID",
  "CREATE INDEX IF NOT EXISTS entriesByPrimaryKey ON entries (idx, primaryKey)",
];

class Backend {
  private isReady = false;
  private readonly native: NativeIndexedDB;

  constructor(native: NativeIndexedDB) {
    this.native = native;
  }

  forget(): void {
    this.isReady = false;
  }

  run(sql: string, parameters: Array<SQLValue> = []): Array<Array<SQLValue>> {
    if (!this.isReady) {
      this.isReady = true;
      for (const statement of schema) this.native(statement, []);
    }
    return this.native(sql, parameters);
  }

  database(name: string): { id: number; version: number } | null {
    const [row] = this.run("SELECT id, version FROM databases WHERE name = ?", [
      name,
    ]);
    return row == null ? null : { id: Number(row[0]), version: Number(row[1]) };
  }

  stores(database: number): Map<string, StoreSchema> {
    const stores = new Map<string, StoreSchema>();
    const byId = new Map<number, StoreSchema>();
    for (const [id, name, keyPath, autoIncrement] of this.run(
      "SELECT id, name, keyPath, generated FROM stores WHERE database = ?",
      [database],
    )) {
      const store: StoreSchema = {
        id: Number(id),
        name: String(name),
        keyPath:
          keyPath == null ? null : (JSON.parse(String(keyPath)) as KeyPath),
        autoIncrement: autoIncrement === 1,
        indexes: new Map(),
      };
      stores.set(store.name, store);
      byId.set(store.id, store);
    }
    for (const [id, store, name, keyPath, isUnique, multiEntry] of this.run(
      "SELECT i.id, i.store, i.name, i.keyPath, i.isUnique, i.multiEntry FROM indexes i JOIN stores s ON s.id = i.store WHERE s.database = ?",
      [database],
    )) {
      byId
        .get(Number(store))
        ?.indexes.set(String(name), {
          id: Number(id),
          name: String(name),
          keyPath: JSON.parse(String(keyPath)) as KeyPath,
          isUnique: isUnique === 1,
          isMultiEntry: multiEntry === 1,
        });
    }
    return stores;
  }

  record(
    store: StoreSchema,
    range: Range,
    column: "key" | "value",
  ): SQLValue | undefined {
    const parameters: Array<SQLValue> = [store.id];
    const where = bounds("key", range, parameters);
    return this.run(
      `SELECT ${column} FROM records WHERE store = ?${where} ORDER BY key LIMIT 1`,
      parameters,
    )[0]?.[0];
  }

  records(
    store: StoreSchema,
    range: Range,
    column: "key" | "value",
    count: number,
  ): Array<SQLValue> {
    const parameters: Array<SQLValue> = [store.id];
    const where = bounds("key", range, parameters);
    parameters.push(count);
    return this.run(
      `SELECT ${column} FROM records WHERE store = ?${where} ORDER BY key LIMIT ?`,
      parameters,
    ).map((row) => row[0] ?? null);
  }

  count(store: StoreSchema, range: Range): number {
    const parameters: Array<SQLValue> = [store.id];
    const where = bounds("key", range, parameters);
    return Number(
      this.run(
        `SELECT count(*) FROM records WHERE store = ?${where}`,
        parameters,
      )[0]?.[0],
    );
  }

  remove(store: StoreSchema, range: Range): void {
    for (const index of store.indexes.values()) {
      const parameters: Array<SQLValue> = [index.id];
      this.run(
        `DELETE FROM entries WHERE idx = ?${bounds("primaryKey", range, parameters)}`,
        parameters,
      );
    }
    const parameters: Array<SQLValue> = [store.id];
    this.run(
      `DELETE FROM records WHERE store = ?${bounds("key", range, parameters)}`,
      parameters,
    );
  }

  put(
    store: StoreSchema,
    value: unknown,
    given: EncodedKey | null,
    isNoOverwrite: boolean,
  ): Key {
    let key = given;
    if (key == null) {
      const generated = Number(
        this.run("SELECT generator FROM stores WHERE id = ?", [
          store.id,
        ])[0]?.[0],
      );
      if (generated > maxGenerated)
        throw fail("ConstraintError", "The key generator has run out of keys.");
      this.run("UPDATE stores SET generator = ? WHERE id = ?", [
        generated + 1,
        store.id,
      ]);
      if (typeof store.keyPath === "string")
        inject(value, store.keyPath, generated);
      key = requireKey(generated);
    } else if (store.autoIncrement) {
      const decoded = decodeKey(key);
      if (typeof decoded === "number")
        this.run(
          "UPDATE stores SET generator = ? WHERE id = ? AND generator <= ?",
          [
            Math.min(Math.floor(decoded), maxGenerated) + 1,
            store.id,
            Math.min(Math.floor(decoded), maxGenerated),
          ],
        );
    }
    const isExists =
      this.run("SELECT 1 FROM records WHERE store = ? AND key = ?", [
        store.id,
        key,
      ]).length > 0;
    if (isExists && isNoOverwrite)
      throw fail("ConstraintError", "A record with this key already exists.");
    const entries = new Array<[IndexSchema, EncodedKey]>();
    for (const index of store.indexes.values()) {
      for (const indexKey of extractKeys(
        value,
        index.keyPath,
        index.isMultiEntry,
      )) {
        if (index.isUnique) {
          const owner = this.run(
            "SELECT primaryKey FROM entries WHERE idx = ? AND key = ? LIMIT 1",
            [index.id, indexKey],
          )[0]?.[0];
          if (owner != null && compareKeys(blob(owner), key) !== 0)
            throw fail(
              "ConstraintError",
              `The unique index "${index.name}" already has this key.`,
            );
        }
        entries.push([index, indexKey]);
      }
    }
    if (isExists)
      for (const index of store.indexes.values())
        this.run("DELETE FROM entries WHERE idx = ? AND primaryKey = ?", [
          index.id,
          key,
        ]);
    this.run(
      "INSERT OR REPLACE INTO records (store, key, value) VALUES (?, ?, ?)",
      [store.id, key, serialize(value)],
    );
    for (const [index, indexKey] of entries)
      this.run(
        "INSERT OR IGNORE INTO entries (idx, key, primaryKey) VALUES (?, ?, ?)",
        [index.id, indexKey, key],
      );
    return decodeKey(key);
  }

  populate(store: StoreSchema, index: IndexSchema): void {
    const owners = new Map<string, EncodedKey>();
    for (const [key, value] of this.run(
      "SELECT key, value FROM records WHERE store = ?",
      [store.id],
    )) {
      const primaryKey = blob(key);
      const indexKeys = extractKeys(
        deserialize(blob(value)),
        index.keyPath,
        index.isMultiEntry,
      );
      for (const indexKey of indexKeys) {
        if (index.isUnique) {
          const text = indexKey.join(",");
          const owner = owners.get(text);
          if (owner != null && compareKeys(owner, primaryKey) !== 0)
            throw fail(
              "ConstraintError",
              `The records break the unique index "${index.name}".`,
            );
          owners.set(text, primaryKey);
        }
        this.run(
          "INSERT OR IGNORE INTO entries (idx, key, primaryKey) VALUES (?, ?, ?)",
          [index.id, indexKey, primaryKey],
        );
      }
    }
  }

  entry(
    store: StoreSchema,
    index: IndexSchema,
    range: Range,
    column: "e.primaryKey" | "r.value",
    count: number,
  ): Array<SQLValue> {
    const parameters: Array<SQLValue> = [store.id, index.id];
    const where = bounds("e.key", range, parameters);
    parameters.push(count);
    return this.run(
      `SELECT ${column} FROM entries e JOIN records r ON r.store = ? AND r.key = e.primaryKey WHERE e.idx = ?${where} ORDER BY e.key, e.primaryKey LIMIT ?`,
      parameters,
    ).map((row) => row[0] ?? null);
  }

  entryCount(index: IndexSchema, range: Range): number {
    const parameters: Array<SQLValue> = [index.id];
    const where = bounds("key", range, parameters);
    return Number(
      this.run(
        `SELECT count(*) FROM entries WHERE idx = ?${where}`,
        parameters,
      )[0]?.[0],
    );
  }
}

class Scheduler {
  private readonly queue = new Array<Job>();
  private running: Job | null = null;

  private pump(): void {
    if (this.running != null) return;
    const next = this.queue.shift();
    if (next == null) return;
    this.running = next;
    next.start();
  }

  add(job: Job): void {
    this.queue.push(job);
    this.pump();
  }

  drop(job: Job): void {
    const position = this.queue.indexOf(job);
    if (position !== -1) this.queue.splice(position, 1);
    if (this.running !== job) {
      return;
    }

    this.running = null;
    this.pump();
  }
}

class IDBVersionChangeEventShim extends EventShim {
  readonly oldVersion: number;
  readonly newVersion: number | null;

  constructor(type: string, init: IDBVersionChangeEventInit = {}) {
    super(type, init);
    this.oldVersion = init.oldVersion ?? 0;
    this.newVersion = init.newVersion ?? null;
  }
}

class DOMStringListShim {
  static {
    platformObject(this.prototype);
  }

  readonly length: number;
  [index: number]: string;

  constructor(token: unknown, names: Array<string> = []) {
    illegal(token);
    this.length = names.length;
    for (const [index, name] of names.entries())
      Object.defineProperty(this, index, { value: name, enumerable: true });
  }

  item(index: number): string | null {
    return this[index] ?? null;
  }

  contains(name: string): boolean {
    return Array.prototype.includes.call(this, name);
  }

  *[Symbol.iterator](): IterableIterator<string> {
    for (let index = 0; index < this.length; index++) yield this[index] ?? "";
  }
}

function byCodeUnit(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function names(values: Iterable<string>): DOMStringListShim {
  return new DOMStringListShim(construct, sorted(values, byCodeUnit));
}

class RequestState {
  readyState: IDBRequestReadyState = "pending";
  result: unknown = undefined;
  error: DOMExceptionShim | null = null;
  readonly shim: IDBRequestShim;
  source: unknown;
  transaction: Transaction | null;

  constructor(
    shim: IDBRequestShim,
    source: unknown,
    transaction: Transaction | null,
  ) {
    this.shim = shim;
    this.source = source;
    this.transaction = transaction;
  }
}

const requests = new WeakMap<object, RequestState>();
const handles = new WeakMap<object, StoreHandle>();

function request(shim: object): RequestState {
  const state = requests.get(shim);
  if (state == null) throw new TypeError("Illegal invocation");
  return state;
}

class IDBRequestShim extends EventTargetShim {
  onsuccess: ((event: EventShim) => unknown) | null = null;
  onerror: ((event: EventShim) => unknown) | null = null;

  constructor(
    token: unknown,
    source: unknown = null,
    transaction: Transaction | null = null,
  ) {
    illegal(token);
    super();
    requests.set(this, new RequestState(this, source, transaction));
  }

  get result(): unknown {
    const state = request(this);
    if (state.readyState === "pending")
      throw fail("InvalidStateError", "The request has not finished.");
    return state.result;
  }

  get error(): DOMExceptionShim | null {
    const state = request(this);
    if (state.readyState === "pending")
      throw fail("InvalidStateError", "The request has not finished.");
    return state.error;
  }

  get source(): unknown {
    return request(this).source;
  }

  get transaction(): IDBTransactionShim | null {
    return request(this).transaction?.shim ?? null;
  }

  get readyState(): IDBRequestReadyState {
    return request(this).readyState;
  }

  get [Symbol.toStringTag](): string {
    return "IDBRequest";
  }
}

class IDBOpenDBRequestShim extends IDBRequestShim {
  onblocked: ((event: IDBVersionChangeEventShim) => unknown) | null = null;

  onupgradeneeded: ((event: IDBVersionChangeEventShim) => unknown) | null =
    null;

  get [Symbol.toStringTag](): string {
    return "IDBOpenDBRequest";
  }
}

type Operation = { request: RequestState; run: () => unknown };

class Transaction {
  private readonly started = withResolvers<void>();
  private isDeactivationScheduled = false;
  private isStepScheduled = false;
  private isStarted = false;
  state: "active" | "inactive" | "committing" | "finished";
  error: DOMExceptionShim | null = null;
  readonly shim: IDBTransactionShim;
  readonly handles = new Map<string, IDBObjectStoreShim>();
  readonly operations = new Array<Operation>();
  readonly finished = withResolvers<"complete" | "abort">();
  snapshot: { version: number; stores: Map<string, StoreSchema> } | null = null;
  readonly factory: Factory;
  readonly connection: Connection;
  readonly scope: Array<string>;
  readonly mode: Mode;

  constructor(
    factory: Factory,
    connection: Connection,
    scope: Array<string>,
    mode: Mode,
  ) {
    this.factory = factory;
    this.connection = connection;
    this.scope = scope;
    this.mode = mode;
    this.shim = new IDBTransactionShim(construct, this);
    setEventParent(this.shim, connection.shim);
    connection.transactions.add(this);
    this.state = "active";
    if (mode !== "versionchange") this.deactivateLater();
    factory.scheduler.add(this);
  }

  private advance(): void {
    if (!this.isStarted || this.state === "finished") return;
    if (this.operations.length > 0) {
      if (this.isStepScheduled) return;
      this.isStepScheduled = true;
      later(() => this.step());
      return;
    }
    if (
      !this.isStepScheduled &&
      (this.state === "inactive" || this.state === "committing")
    )
      this.commit();
  }

  private step(): void {
    this.isStepScheduled = false;
    if (this.state === "finished") return;
    const operation = this.operations.shift();
    if (operation == null) {
      this.advance();
      return;
    }
    const { request: state } = operation;
    try {
      state.result = operation.run();
      state.error = null;
    } catch (error) {
      state.result = undefined;
      state.error =
        error instanceof DOMExceptionShim
          ? error
          : fail("UnknownError", String(error));
    }
    state.readyState = "done";
    if (this.state === "inactive") this.state = "active";
    const isError = state.error != null;
    const event = new EventShim(isError ? "error" : "success", {
      bubbles: isError,
      cancelable: isError,
    });
    state.shim.dispatchEvent(event);
    if (this.isFinished) return;
    this.deactivateLater();
    if (hasListenerFailed(event))
      this.abort(fail("AbortError", "An event listener threw an exception."));
    else if (isError && !event.defaultPrevented) this.abort(state.error);
    else this.advance();
  }

  private commit(): void {
    this.state = "finished";
    try {
      this.factory.backend.run("COMMIT");
    } catch {
      this.state = "committing";
      this.abort(
        fail("UnknownError", "The database could not commit the transaction."),
      );
      return;
    }
    later(() => {
      this.shim.dispatchEvent(new EventShim("complete"));
      this.close();
      this.finished.resolve("complete");
    });
  }

  private close(): void {
    this.factory.scheduler.drop(this);
    this.connection.transactions.delete(this);
    this.connection.settle();
  }

  get isActive(): boolean {
    return this.state === "active";
  }

  get isFinished(): boolean {
    return this.state === "finished";
  }

  get whenStarted(): Promise<void> {
    return this.started.promise;
  }

  start(): void {
    if (this.state === "finished") return;
    try {
      this.factory.backend.run(
        this.mode === "readonly" ? "BEGIN" : "BEGIN IMMEDIATE",
      );
    } catch (error) {
      if (this.mode === "versionchange" && String(error).includes("locked")) {
        later(() => this.start());
        return;
      }
      this.abort(
        fail("UnknownError", "The database could not start a transaction."),
      );
      return;
    }
    this.isStarted = true;
    this.started.resolve();
    this.advance();
  }

  deactivateLater(): void {
    if (this.isDeactivationScheduled) return;
    this.isDeactivationScheduled = true;
    later(() => {
      this.isDeactivationScheduled = false;
      if (this.state === "active") this.state = "inactive";
      this.advance();
    });
  }

  add(state: RequestState, run: () => unknown): void {
    state.readyState = "pending";
    this.operations.push({ request: state, run });
    this.advance();
  }

  requireActive(): void {
    if (!this.isActive)
      throw fail("TransactionInactiveError", "The transaction is not active.");
  }

  abort(error: DOMExceptionShim | null): void {
    if (this.state === "finished") return;
    this.state = "finished";
    this.error = error;
    if (this.isStarted)
      try {
        this.factory.backend.run("ROLLBACK");
      } catch {}
    if (this.snapshot != null) {
      this.connection.version = this.snapshot.version;
      this.connection.stores = this.snapshot.stores;
    }
    for (const handle of this.handles.values()) handles.get(handle)?.refresh();
    const pending = this.operations.splice(0);
    later(() => {
      for (const { request: state } of pending) {
        state.readyState = "done";
        state.result = undefined;
        state.error = fail("AbortError", "The transaction was aborted.");
        state.shim.dispatchEvent(
          new EventShim("error", { bubbles: true, cancelable: true }),
        );
      }
      this.shim.dispatchEvent(new EventShim("abort", { bubbles: true }));
      this.close();
      this.finished.resolve("abort");
    });
    if (!this.isStarted) this.started.resolve();
  }

  objectStore(name: string): IDBObjectStoreShim {
    if (this.state === "finished")
      throw fail("InvalidStateError", "The transaction has finished.");
    const store = this.connection.stores.get(name);
    if (
      store == null ||
      (this.mode !== "versionchange" && !this.scope.includes(name))
    )
      throw fail(
        "NotFoundError",
        `The object store "${name}" isn't in this transaction.`,
      );
    let handle = this.handles.get(name);
    if (handle == null) {
      handle = new IDBObjectStoreShim(construct, new StoreHandle(this, store));
      this.handles.set(name, handle);
    }
    return handle;
  }
}

const transactions = new WeakMap<object, Transaction>();

function transaction(shim: object): Transaction {
  const state = transactions.get(shim);
  if (state == null) throw new TypeError("Illegal invocation");
  return state;
}

class IDBTransactionShim extends EventTargetShim {
  oncomplete: ((event: EventShim) => unknown) | null = null;
  onerror: ((event: EventShim) => unknown) | null = null;
  onabort: ((event: EventShim) => unknown) | null = null;

  constructor(token: unknown, state?: Transaction) {
    illegal(token);
    super();
    if (state != null) transactions.set(this, state);
  }

  get objectStoreNames(): DOMStringListShim {
    const state = transaction(this);
    return names(
      state.mode === "versionchange"
        ? state.connection.stores.keys()
        : state.scope,
    );
  }

  get mode(): Mode {
    return transaction(this).mode;
  }

  get durability(): IDBTransactionDurability {
    return "default";
  }

  get db(): IDBDatabaseShim {
    return transaction(this).connection.shim;
  }

  get error(): DOMExceptionShim | null {
    return transaction(this).error;
  }

  objectStore(name: string): IDBObjectStoreShim {
    return transaction(this).objectStore(name);
  }

  abort(): void {
    const state = transaction(this);
    if (state.state === "finished" || state.state === "committing")
      throw fail("InvalidStateError", "The transaction has finished.");
    state.abort(null);
  }

  commit(): void {
    const state = transaction(this);
    if (!state.isActive)
      throw fail("InvalidStateError", "The transaction is not active.");
    state.state = "committing";
    state.deactivateLater();
  }

  get [Symbol.toStringTag](): string {
    return "IDBTransaction";
  }
}

class StoreHandle {
  isDeleted = false;
  readonly indexes = new Map<string, IDBIndexShim>();
  readonly transaction: Transaction;
  schema: StoreSchema;

  constructor(transaction: Transaction, schema: StoreSchema) {
    this.transaction = transaction;
    this.schema = schema;
  }

  refresh(): void {
    const current = this.transaction.connection.stores.get(this.schema.name);
    if (current == null) this.isDeleted = true;
    else this.schema = current;
  }

  check(isWrite = false): void {
    if (this.isDeleted)
      throw fail("InvalidStateError", "The object store has been deleted.");
    this.transaction.requireActive();
    if (isWrite && this.transaction.mode === "readonly")
      throw fail("ReadOnlyError", "The transaction is read-only.");
  }

  request(source: unknown, run: () => unknown): IDBRequestShim {
    const shim = new IDBRequestShim(construct, source, this.transaction);
    setEventParent(shim, this.transaction.shim);
    this.transaction.add(request(shim), run);
    return shim;
  }

  put(
    source: unknown,
    value: unknown,
    key: unknown,
    isNoOverwrite: boolean,
  ): IDBRequestShim {
    this.check(true);
    const { keyPath, autoIncrement } = this.schema;
    if (keyPath != null && key !== undefined)
      throw fail(
        "DataError",
        "The object store uses in-line keys, so the key argument must be left out.",
      );
    if (keyPath == null && !autoIncrement && key === undefined)
      throw fail(
        "DataError",
        "The object store uses out-of-line keys and has no key generator, so it needs a key.",
      );
    let encoded = key === undefined ? null : requireKey(key);
    const clone = structuredCloneShim(value);
    if (keyPath != null) {
      const extracted = evaluate(clone, keyPath);
      if (extracted !== failure) encoded = requireKey(extracted);
      else if (
        !autoIncrement ||
        typeof keyPath !== "string" ||
        !canInject(clone, keyPath)
      )
        throw fail(
          "DataError",
          "The value doesn't have a valid key at the object store's key path.",
        );
    }
    const { backend } = this.transaction.factory;
    return this.request(source, () =>
      backend.put(this.schema, clone, encoded, isNoOverwrite),
    );
  }

  index(name: string): IDBIndexShim {
    if (this.isDeleted)
      throw fail("InvalidStateError", "The object store has been deleted.");
    if (this.transaction.state === "finished")
      throw fail("InvalidStateError", "The transaction has finished.");
    const schema = this.schema.indexes.get(name);
    if (schema == null)
      throw fail("NotFoundError", `The index "${name}" doesn't exist.`);
    let handle = this.indexes.get(name);
    if (handle == null) {
      handle = new IDBIndexShim(construct, new IndexHandle(this, schema));
      this.indexes.set(name, handle);
    }
    return handle;
  }
}

function storeHandle(shim: object): StoreHandle {
  const handle = handles.get(shim);
  if (handle == null) throw new TypeError("Illegal invocation");
  return handle;
}

function requireUpgrade(handle: StoreHandle): void {
  if (handle.transaction.mode !== "versionchange")
    throw fail("InvalidStateError", "The database isn't being upgraded.");
  if (handle.isDeleted)
    throw fail("InvalidStateError", "The object store has been deleted.");
  handle.transaction.requireActive();
}

function direction(value: unknown): Direction {
  const text = value === undefined ? "next" : String(value);
  if (
    text !== "next" &&
    text !== "nextunique" &&
    text !== "prev" &&
    text !== "prevunique"
  )
    throw new TypeError(`"${text}" isn't a valid cursor direction.`);
  return text;
}

class IDBObjectStoreShim {
  static {
    platformObject(this.prototype);
  }

  constructor(token: unknown, handle?: StoreHandle) {
    illegal(token);
    if (handle != null) handles.set(this, handle);
  }

  get name(): string {
    return storeHandle(this).schema.name;
  }

  set name(value: string) {
    const handle = storeHandle(this);
    requireUpgrade(handle);
    const name = value;
    if (name === handle.schema.name) return;
    const { connection, factory } = handle.transaction;
    if (connection.stores.has(name))
      throw fail(
        "ConstraintError",
        `An object store named "${name}" already exists.`,
      );
    factory.backend.run("UPDATE stores SET name = ? WHERE id = ?", [
      name,
      handle.schema.id,
    ]);
    connection.stores.delete(handle.schema.name);
    handle.transaction.handles.delete(handle.schema.name);
    handle.schema.name = name;
    connection.stores.set(name, handle.schema);
    handle.transaction.handles.set(name, this);
  }

  get keyPath(): KeyPath | null {
    return copyPath(storeHandle(this).schema.keyPath);
  }

  get indexNames(): DOMStringListShim {
    return names(storeHandle(this).schema.indexes.keys());
  }

  get transaction(): IDBTransactionShim {
    return storeHandle(this).transaction.shim;
  }

  get autoIncrement(): boolean {
    return storeHandle(this).schema.autoIncrement;
  }

  put(value: unknown, key?: unknown): IDBRequestShim {
    return storeHandle(this).put(this, value, key, false);
  }

  add(value: unknown, key?: unknown): IDBRequestShim {
    return storeHandle(this).put(this, value, key, true);
  }

  delete(query: unknown): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check(true);
    const range = toRange(query, false);
    return handle.request(this, () =>
      handle.transaction.factory.backend.remove(handle.schema, range),
    );
  }

  clear(): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check(true);
    return handle.request(this, () =>
      handle.transaction.factory.backend.remove(handle.schema, {
        lower: null,
        upper: null,
        lowerOpen: true,
        upperOpen: true,
      }),
    );
  }

  get(query: unknown): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check();
    const range = toRange(query, false);
    return handle.request(this, () => {
      const value = handle.transaction.factory.backend.record(
        handle.schema,
        range,
        "value",
      );
      return value == null ? undefined : deserialize(blob(value));
    });
  }

  getKey(query: unknown): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check();
    const range = toRange(query, false);
    return handle.request(this, () => {
      const key = handle.transaction.factory.backend.record(
        handle.schema,
        range,
        "key",
      );
      return key == null ? undefined : decodeKey(blob(key));
    });
  }

  getAll(query?: unknown, count?: unknown): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check();
    const range = toRange(query);
    const most = limit(count);
    return handle.request(this, () =>
      handle.transaction.factory.backend
        .records(handle.schema, range, "value", most)
        .map((value) => deserialize(blob(value))),
    );
  }

  getAllKeys(query?: unknown, count?: unknown): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check();
    const range = toRange(query);
    const most = limit(count);
    return handle.request(this, () =>
      handle.transaction.factory.backend
        .records(handle.schema, range, "key", most)
        .map((key) => decodeKey(blob(key))),
    );
  }

  count(query?: unknown): IDBRequestShim {
    const handle = storeHandle(this);
    handle.check();
    const range = toRange(query);
    return handle.request(this, () =>
      handle.transaction.factory.backend.count(handle.schema, range),
    );
  }

  openCursor(query?: unknown, order?: unknown): IDBRequestShim {
    return openCursor(storeHandle(this), this, null, query, order, true);
  }

  openKeyCursor(query?: unknown, order?: unknown): IDBRequestShim {
    return openCursor(storeHandle(this), this, null, query, order, false);
  }

  index(name: string): IDBIndexShim {
    return storeHandle(this).index(name);
  }

  createIndex(
    name: string,
    path: string | Array<string>,
    options: IDBIndexParameters = {},
  ): IDBIndexShim {
    const handle = storeHandle(this);
    requireUpgrade(handle);
    const indexName = name;
    if (handle.schema.indexes.has(indexName))
      throw fail(
        "ConstraintError",
        `An index named "${indexName}" already exists.`,
      );
    const keyPath = toKeyPath(path);
    if (keyPath == null)
      throw fail(
        "SyntaxError",
        "The keyPath argument contains an invalid key path.",
      );
    const isMultiEntry = Boolean(options.multiEntry);
    if (isMultiEntry && Array.isArray(keyPath))
      throw fail(
        "InvalidAccessError",
        "A multiEntry index can't have an array key path.",
      );
    const isUnique = Boolean(options.unique);
    const { backend } = handle.transaction.factory;
    backend.run(
      "INSERT INTO indexes (store, name, keyPath, isUnique, multiEntry) VALUES (?, ?, ?, ?, ?)",
      [
        handle.schema.id,
        indexName,
        JSON.stringify(keyPath),
        isUnique ? 1 : 0,
        isMultiEntry ? 1 : 0,
      ],
    );
    const id = Number(backend.run("SELECT last_insert_rowid()")[0]?.[0]);
    const index: IndexSchema = {
      id,
      name: indexName,
      keyPath,
      isUnique,
      isMultiEntry,
    };
    handle.schema.indexes.set(indexName, index);
    try {
      backend.populate(handle.schema, index);
    } catch (error) {
      const reason =
        error instanceof DOMExceptionShim
          ? error
          : fail("UnknownError", String(error));
      later(() => handle.transaction.abort(reason));
    }
    return handle.index(indexName);
  }

  deleteIndex(name: string): void {
    const handle = storeHandle(this);
    requireUpgrade(handle);
    const indexName = name;
    const index = handle.schema.indexes.get(indexName);
    if (index == null)
      throw fail("NotFoundError", `The index "${indexName}" doesn't exist.`);
    handle.transaction.factory.backend.run("DELETE FROM indexes WHERE id = ?", [
      index.id,
    ]);
    handle.schema.indexes.delete(indexName);
    const shim = handle.indexes.get(indexName);
    if (shim != null) indexHandle(shim).isDeleted = true;
    handle.indexes.delete(indexName);
  }

  get [Symbol.toStringTag](): string {
    return "IDBObjectStore";
  }
}

class IndexHandle {
  isDeleted = false;
  readonly store: StoreHandle;
  schema: IndexSchema;

  constructor(store: StoreHandle, schema: IndexSchema) {
    this.store = store;
    this.schema = schema;
  }

  check(): void {
    if (this.isDeleted || this.store.isDeleted)
      throw fail("InvalidStateError", "The index has been deleted.");
    this.store.transaction.requireActive();
  }
}

const indexHandles = new WeakMap<object, IndexHandle>();

function indexHandle(shim: object): IndexHandle {
  const handle = indexHandles.get(shim);
  if (handle == null) throw new TypeError("Illegal invocation");
  return handle;
}

class IDBIndexShim {
  static {
    platformObject(this.prototype);
  }

  constructor(token: unknown, handle?: IndexHandle) {
    illegal(token);
    if (handle != null) indexHandles.set(this, handle);
  }

  private query(
    query: unknown,
    isNullAllowed: boolean,
    run: (handle: IndexHandle, range: Range) => unknown,
  ): IDBRequestShim {
    const handle = indexHandle(this);
    handle.check();
    const range = toRange(query, isNullAllowed);
    return handle.store.request(this, () => run(handle, range));
  }

  get name(): string {
    return indexHandle(this).schema.name;
  }

  set name(value: string) {
    const handle = indexHandle(this);
    requireUpgrade(handle.store);
    const name = value;
    if (name === handle.schema.name) return;
    const { indexes } = handle.store.schema;
    if (indexes.has(name))
      throw fail("ConstraintError", `An index named "${name}" already exists.`);
    handle.store.transaction.factory.backend.run(
      "UPDATE indexes SET name = ? WHERE id = ?",
      [name, handle.schema.id],
    );
    indexes.delete(handle.schema.name);
    handle.store.indexes.delete(handle.schema.name);
    handle.schema.name = name;
    indexes.set(name, handle.schema);
    handle.store.indexes.set(name, this);
  }

  get objectStore(): IDBObjectStoreShim {
    const handle = indexHandle(this);
    return handle.store.transaction.objectStore(handle.store.schema.name);
  }

  get keyPath(): KeyPath {
    return copyPath(indexHandle(this).schema.keyPath) ?? "";
  }

  get multiEntry(): boolean {
    return indexHandle(this).schema.isMultiEntry;
  }

  get unique(): boolean {
    return indexHandle(this).schema.isUnique;
  }

  get(query: unknown): IDBRequestShim {
    return this.query(query, false, (handle, range) => {
      const [value] = handle.store.transaction.factory.backend.entry(
        handle.store.schema,
        handle.schema,
        range,
        "r.value",
        1,
      );
      return value == null ? undefined : deserialize(blob(value));
    });
  }

  getKey(query: unknown): IDBRequestShim {
    return this.query(query, false, (handle, range) => {
      const [key] = handle.store.transaction.factory.backend.entry(
        handle.store.schema,
        handle.schema,
        range,
        "e.primaryKey",
        1,
      );
      return key == null ? undefined : decodeKey(blob(key));
    });
  }

  getAll(query?: unknown, count?: unknown): IDBRequestShim {
    const most = limit(count);
    return this.query(query, true, (handle, range) =>
      handle.store.transaction.factory.backend
        .entry(handle.store.schema, handle.schema, range, "r.value", most)
        .map((value) => deserialize(blob(value))),
    );
  }

  getAllKeys(query?: unknown, count?: unknown): IDBRequestShim {
    const most = limit(count);
    return this.query(query, true, (handle, range) =>
      handle.store.transaction.factory.backend
        .entry(handle.store.schema, handle.schema, range, "e.primaryKey", most)
        .map((key) => decodeKey(blob(key))),
    );
  }

  count(query?: unknown): IDBRequestShim {
    return this.query(query, true, (handle, range) =>
      handle.store.transaction.factory.backend.entryCount(handle.schema, range),
    );
  }

  openCursor(query?: unknown, order?: unknown): IDBRequestShim {
    const handle = indexHandle(this);
    if (handle.isDeleted)
      throw fail("InvalidStateError", "The index has been deleted.");
    return openCursor(handle.store, this, handle, query, order, true);
  }

  openKeyCursor(query?: unknown, order?: unknown): IDBRequestShim {
    const handle = indexHandle(this);
    if (handle.isDeleted)
      throw fail("InvalidStateError", "The index has been deleted.");
    return openCursor(handle.store, this, handle, query, order, false);
  }

  get [Symbol.toStringTag](): string {
    return "IDBIndex";
  }
}

type Target = { key: EncodedKey; primaryKey: EncodedKey | null };

class Cursor {
  key: EncodedKey | null = null;
  primaryKey: EncodedKey | null = null;
  value: unknown = undefined;
  decoded: { key: Key; primaryKey: Key } | null = null;
  isLoaded = false;
  request: RequestState | null = null;
  shim: IDBCursorShim | null = null;
  readonly store: StoreHandle;
  readonly index: IndexHandle | null;
  readonly source: unknown;
  readonly range: Range;
  readonly direction: Direction;
  readonly hasValue: boolean;

  constructor(
    store: StoreHandle,
    index: IndexHandle | null,
    source: unknown,
    range: Range,
    direction: Direction,
    hasValue: boolean,
  ) {
    this.store = store;
    this.index = index;
    this.source = source;
    this.range = range;
    this.direction = direction;
    this.hasValue = hasValue;
  }

  private get backend(): Backend {
    return this.store.transaction.factory.backend;
  }

  private isForward(): boolean {
    return this.direction === "next" || this.direction === "nextunique";
  }

  private storeRow(
    count: number,
    target: Target | null,
  ): Array<SQLValue> | undefined {
    const isForward = this.isForward();
    const parameters: Array<SQLValue> = [this.store.schema.id];
    let where = bounds("key", this.range, parameters);
    if (this.key != null) {
      where += ` AND key ${isForward ? ">" : "<"} ?`;
      parameters.push(this.key);
    }
    if (target != null) {
      where += ` AND key ${isForward ? ">=" : "<="} ?`;
      parameters.push(target.key);
    }
    parameters.push(count - 1);
    const columns = this.hasValue ? "key, key, value" : "key, key";
    return this.backend.run(
      `SELECT ${columns} FROM records WHERE store = ?${where} ORDER BY key ${isForward ? "ASC" : "DESC"} LIMIT 1 OFFSET ?`,
      parameters,
    )[0];
  }

  private indexRow(
    count: number,
    target: Target | null,
  ): Array<SQLValue> | undefined {
    const index = this.index!;
    const isForward = this.isForward();
    const isUnique =
      this.direction === "nextunique" || this.direction === "prevunique";
    const order = isForward ? "ASC" : "DESC";
    const after = isForward ? ">" : "<";
    const parameters: Array<SQLValue> = [index.schema.id];
    let where = bounds("e.key", this.range, parameters);
    if (this.key != null && this.primaryKey != null) {
      if (isUnique) {
        where += ` AND e.key ${after} ?`;
        parameters.push(this.key);
      } else {
        where += ` AND (e.key ${after} ? OR (e.key = ? AND e.primaryKey ${after} ?))`;
        parameters.push(this.key, this.key, this.primaryKey);
      }
    }
    if (target != null) {
      if (target.primaryKey == null) {
        where += ` AND e.key ${after}= ?`;
        parameters.push(target.key);
      } else {
        where += ` AND (e.key ${after} ? OR (e.key = ? AND e.primaryKey ${after}= ?))`;
        parameters.push(target.key, target.key, target.primaryKey);
      }
    }
    const join = this.hasValue
      ? `SELECT e.key, e.primaryKey, r.value FROM entries e JOIN records r ON r.store = ${String(this.store.schema.id)} AND r.key = e.primaryKey`
      : "SELECT e.key, e.primaryKey FROM entries e";
    if (!isUnique) {
      parameters.push(count - 1);
      return this.backend.run(
        `${join} WHERE e.idx = ?${where} ORDER BY e.key ${order}, e.primaryKey ${order} LIMIT 1 OFFSET ?`,
        parameters,
      )[0];
    }
    parameters.push(count - 1);
    const [found] = this.backend.run(
      `SELECT DISTINCT e.key FROM entries e WHERE e.idx = ?${where} ORDER BY e.key ${order} LIMIT 1 OFFSET ?`,
      parameters,
    );
    if (found == null) return undefined;
    return this.backend.run(
      `${join} WHERE e.idx = ? AND e.key = ? ORDER BY e.primaryKey ASC LIMIT 1`,
      [index.schema.id, found[0] ?? null],
    )[0];
  }

  iterate(count: number, target: Target | null): unknown {
    const row =
      this.index == null
        ? this.storeRow(count, target)
        : this.indexRow(count, target);
    if (row == null) {
      this.key = null;
      this.primaryKey = null;
      this.value = undefined;
      this.decoded = null;
      return null;
    }
    const [key, primaryKey, value] = row;
    this.key = blob(key);
    this.primaryKey = blob(primaryKey);
    this.decoded = null;
    this.value = this.hasValue ? deserialize(blob(value)) : undefined;
    this.isLoaded = true;
    return this.shim;
  }

  check(): void {
    if (this.store.isDeleted || this.index?.isDeleted === true)
      throw fail("InvalidStateError", "The cursor's source has been deleted.");
    this.store.transaction.requireActive();
    if (!this.isLoaded)
      throw fail("InvalidStateError", "The cursor is moving or has finished.");
  }

  move(count: number, target: Target | null): void {
    this.isLoaded = false;
    const state = this.request!;
    this.store.transaction.add(state, () => this.iterate(count, target));
  }
}

const cursors = new WeakMap<object, Cursor>();

function cursor(shim: object): Cursor {
  const state = cursors.get(shim);
  if (state == null) throw new TypeError("Illegal invocation");
  return state;
}

function openCursor(
  store: StoreHandle,
  source: unknown,
  index: IndexHandle | null,
  query: unknown,
  order: unknown,
  hasValue: boolean,
): IDBRequestShim {
  if (index == null) store.check();
  else index.check();
  const range = toRange(query);
  const state = new Cursor(
    store,
    index,
    source,
    range,
    direction(order),
    hasValue,
  );
  state.shim = hasValue
    ? new IDBCursorWithValueShim(construct, state)
    : new IDBCursorShim(construct, state);
  const shim = store.request(source, () => state.iterate(1, null));
  state.request = request(shim);
  return shim;
}

class IDBCursorShim {
  static {
    platformObject(this.prototype);
  }

  constructor(token: unknown, state?: Cursor) {
    illegal(token);
    if (state != null) cursors.set(this, state);
  }

  private get decoded(): { key: Key; primaryKey: Key } | null {
    const state = cursor(this);
    if (state.key == null || state.primaryKey == null) return null;
    state.decoded ??= {
      key: decodeKey(state.key),
      primaryKey: decodeKey(state.primaryKey),
    };
    return state.decoded;
  }

  get source(): unknown {
    return cursor(this).source;
  }

  get direction(): Direction {
    return cursor(this).direction;
  }

  get key(): Key | undefined {
    return this.decoded?.key;
  }

  get primaryKey(): Key | undefined {
    return this.decoded?.primaryKey;
  }

  get request(): IDBRequestShim | null {
    return cursor(this).request?.shim ?? null;
  }

  advance(count: number): void {
    const number = Math.trunc(count);
    if (!Number.isFinite(number) || number < 1 || number > 0xff_ff_ff_ff)
      throw new TypeError("The count must be a positive integer.");
    const state = cursor(this);
    state.check();
    state.move(number, null);
  }

  continue(key?: unknown): void {
    const state = cursor(this);
    state.check();
    let target: Target | null = null;
    if (key !== undefined) {
      const encoded = requireKey(key);
      if (state.key != null) {
        const order = compareKeys(encoded, state.key);
        const isForward =
          state.direction === "next" || state.direction === "nextunique";
        if (isForward ? order <= 0 : order >= 0)
          throw fail("DataError", "The key is behind the cursor's position.");
      }
      target = { key: encoded, primaryKey: null };
    }
    state.move(1, target);
  }

  continuePrimaryKey(key: unknown, primaryKey: unknown): void {
    const state = cursor(this);
    if (state.store.isDeleted || state.index?.isDeleted === true)
      throw fail("InvalidStateError", "The cursor's source has been deleted.");
    if (state.index == null)
      throw fail(
        "InvalidAccessError",
        "Only index cursors take a primary key.",
      );
    if (state.direction === "nextunique" || state.direction === "prevunique")
      throw fail(
        "InvalidAccessError",
        "A unique cursor can't continue to a primary key.",
      );
    state.check();
    const encoded = requireKey(key);
    const encodedPrimary = requireKey(primaryKey);
    if (state.key != null && state.primaryKey != null) {
      const order = compareKeys(encoded, state.key);
      const primaryOrder = compareKeys(encodedPrimary, state.primaryKey);
      const isBehind =
        state.direction === "next"
          ? order < 0 || (order === 0 && primaryOrder <= 0)
          : order > 0 || (order === 0 && primaryOrder >= 0);
      if (isBehind)
        throw fail("DataError", "The key is behind the cursor's position.");
    }
    state.move(1, { key: encoded, primaryKey: encodedPrimary });
  }

  update(value: unknown): IDBRequestShim {
    const state = cursor(this);
    state.store.check(true);
    state.check();
    if (!state.hasValue)
      throw fail("InvalidStateError", "A key cursor can't update a record.");
    const primaryKey = state.primaryKey!;
    const { keyPath } = state.store.schema;
    if (keyPath != null) {
      const clone = structuredCloneShim(value);
      const extracted = evaluate(clone, keyPath);
      const encoded = extracted === failure ? null : encodeKey(extracted);
      if (encoded == null || compareKeys(encoded, primaryKey) !== 0)
        throw fail(
          "DataError",
          "The value's key doesn't match the cursor's primary key.",
        );
    }
    return state.store.put(
      this,
      value,
      keyPath == null ? decodeKey(primaryKey) : undefined,
      false,
    );
  }

  delete(): IDBRequestShim {
    const state = cursor(this);
    state.store.check(true);
    state.check();
    if (!state.hasValue)
      throw fail("InvalidStateError", "A key cursor can't delete a record.");
    const key = state.primaryKey!;
    return state.store.request(this, () =>
      state.store.transaction.factory.backend.remove(state.store.schema, {
        lower: key,
        upper: key,
        lowerOpen: false,
        upperOpen: false,
      }),
    );
  }

  get [Symbol.toStringTag](): string {
    return "IDBCursor";
  }
}

class IDBCursorWithValueShim extends IDBCursorShim {
  get value(): unknown {
    return cursor(this).value;
  }

  get [Symbol.toStringTag](): string {
    return "IDBCursorWithValue";
  }
}

class Connection {
  closePending = false;
  isClosed = false;
  upgrade: Transaction | null = null;
  readonly transactions = new Set<Transaction>();
  readonly shim: IDBDatabaseShim;
  readonly factory: Factory;
  readonly name: string;
  readonly id: number;
  version: number;
  stores: Map<string, StoreSchema>;

  constructor(
    factory: Factory,
    name: string,
    id: number,
    version: number,
    stores: Map<string, StoreSchema>,
  ) {
    this.factory = factory;
    this.name = name;
    this.id = id;
    this.version = version;
    this.stores = stores;
    this.shim = new IDBDatabaseShim(construct, this);
  }

  close(): void {
    this.closePending = true;
    this.settle();
  }

  forceClose(): void {
    if (this.isClosed) return;
    this.closePending = true;
    for (const transaction of this.transactions)
      transaction.abort(fail("AbortError", "The storage was cleared."));
    this.isClosed = true;
    this.factory.closed(this);
    later(() => this.shim.dispatchEvent(new EventShim("close")));
  }

  settle(): void {
    if (!this.closePending || this.isClosed || this.transactions.size > 0)
      return;
    this.isClosed = true;
    this.factory.closed(this);
  }
}

const connections = new WeakMap<object, Connection>();

function connection(shim: object): Connection {
  const state = connections.get(shim);
  if (state == null) throw new TypeError("Illegal invocation");
  return state;
}

function scopeNames(value: unknown): Array<string> {
  if (typeof value === "string") return [value];
  if (
    typeof value === "object" &&
    value != null &&
    typeof Reflect.get(value, Symbol.iterator) === "function"
  )
    return sorted(
      new Set(Array.from(value as Iterable<unknown>, String)),
      byCodeUnit,
    );
  return [String(value)];
}

class IDBDatabaseShim extends EventTargetShim {
  onabort: ((event: EventShim) => unknown) | null = null;
  onclose: ((event: EventShim) => unknown) | null = null;
  onerror: ((event: EventShim) => unknown) | null = null;

  onversionchange: ((event: IDBVersionChangeEventShim) => unknown) | null =
    null;

  constructor(token: unknown, state?: Connection) {
    illegal(token);
    super();
    if (state != null) connections.set(this, state);
  }

  get name(): string {
    return connection(this).name;
  }

  get version(): number {
    return connection(this).version;
  }

  get objectStoreNames(): DOMStringListShim {
    return names(connection(this).stores.keys());
  }

  createObjectStore(
    name: string,
    options: IDBObjectStoreParameters = {},
  ): IDBObjectStoreShim {
    const state = connection(this);
    const upgrade = state.upgrade;
    if (upgrade == null || upgrade.state === "finished")
      throw fail("InvalidStateError", "The database isn't being upgraded.");
    upgrade.requireActive();
    const keyPath = toKeyPath(options.keyPath);
    const storeName = name;
    if (state.stores.has(storeName))
      throw fail(
        "ConstraintError",
        `An object store named "${storeName}" already exists.`,
      );
    const isAutoIncrement = Boolean(options.autoIncrement);
    if (isAutoIncrement && (keyPath === "" || Array.isArray(keyPath)))
      throw fail(
        "InvalidAccessError",
        "A key generator needs a non-empty string key path or none.",
      );
    const { backend } = state.factory;
    backend.run(
      "INSERT INTO stores (database, name, keyPath, generated) VALUES (?, ?, ?, ?)",
      [
        state.id,
        storeName,
        keyPath == null ? null : JSON.stringify(keyPath),
        isAutoIncrement ? 1 : 0,
      ],
    );
    const id = Number(backend.run("SELECT last_insert_rowid()")[0]?.[0]);
    state.stores.set(storeName, {
      id,
      name: storeName,
      keyPath,
      autoIncrement: isAutoIncrement,
      indexes: new Map(),
    });
    return upgrade.objectStore(storeName);
  }

  deleteObjectStore(name: string): void {
    const state = connection(this);
    const upgrade = state.upgrade;
    if (upgrade == null || upgrade.state === "finished")
      throw fail("InvalidStateError", "The database isn't being upgraded.");
    upgrade.requireActive();
    const storeName = name;
    const store = state.stores.get(storeName);
    if (store == null)
      throw fail(
        "NotFoundError",
        `The object store "${storeName}" doesn't exist.`,
      );
    state.factory.backend.run("DELETE FROM stores WHERE id = ?", [store.id]);
    state.stores.delete(storeName);
    const handle = upgrade.handles.get(storeName);
    if (handle != null) storeHandle(handle).isDeleted = true;
    upgrade.handles.delete(storeName);
  }

  transaction(
    storeNames: string | Iterable<string>,
    mode: IDBTransactionMode = "readonly",
  ): IDBTransactionShim {
    const state = connection(this);
    if (state.closePending)
      throw fail("InvalidStateError", "The database connection is closing.");
    if (state.upgrade != null && state.upgrade.state !== "finished")
      throw fail("InvalidStateError", "The database is being upgraded.");
    const scope = scopeNames(storeNames);
    for (const name of scope)
      if (!state.stores.has(name))
        throw fail(
          "NotFoundError",
          `The object store "${name}" doesn't exist.`,
        );
    if (scope.length === 0)
      throw fail(
        "InvalidAccessError",
        "The transaction needs at least one object store.",
      );
    const text = mode;
    if (text !== "readonly" && text !== "readwrite")
      throw new TypeError(`"${text}" isn't a valid transaction mode.`);
    return new Transaction(state.factory, state, scope, text).shim;
  }

  close(): void {
    connection(this).close();
  }

  get [Symbol.toStringTag](): string {
    return "IDBDatabase";
  }
}

class Factory {
  private readonly open = new Map<string, Set<Connection>>();
  private readonly queues = new Map<string, Promise<void>>();

  private waiters = new Array<{
    connections: Array<Connection>;
    resolve: () => void;
  }>();

  readonly backend: Backend;
  readonly scheduler = new Scheduler();

  constructor(native: NativeIndexedDB) {
    this.backend = new Backend(native);
  }

  private async closeOthers(
    name: string,
    request: IDBRequestShim,
    oldVersion: number,
    newVersion: number | null,
  ): Promise<void> {
    const others = [...(this.open.get(name) ?? [])].filter(
      (other) => !other.closePending,
    );
    for (const other of others)
      if (!other.closePending)
        other.shim.dispatchEvent(
          new IDBVersionChangeEventShim("versionchange", {
            oldVersion,
            newVersion,
          }),
        );
    const waiting = [...(this.open.get(name) ?? [])];
    if (waiting.every((other) => other.isClosed)) return;
    await nextTask();
    if (waiting.every((other) => other.isClosed)) return;
    const unblocked = new Promise<void>((resolve) => {
      this.waiters.push({ connections: waiting, resolve });
    });
    request.dispatchEvent(
      new IDBVersionChangeEventShim("blocked", { oldVersion, newVersion }),
    );
    await unblocked;
  }

  private finish(state: RequestState, result: unknown, event: EventShim): void {
    state.readyState = "done";
    state.result = result;
    state.error = null;
    state.shim.dispatchEvent(event);
  }

  private reject(state: RequestState, error: DOMExceptionShim): void {
    state.readyState = "done";
    state.result = undefined;
    state.error = error;
    state.shim.dispatchEvent(
      new EventShim("error", { bubbles: true, cancelable: true }),
    );
  }

  private track(state: Connection): void {
    let set = this.open.get(state.name);
    if (set == null) {
      set = new Set();
      this.open.set(state.name, set);
    }
    set.add(state);
  }

  private async upgrade(
    state: RequestState,
    opened: Connection,
    oldVersion: number,
    version: number,
  ): Promise<boolean> {
    const upgrade = new Transaction(this, opened, [], "versionchange");
    upgrade.snapshot = {
      version: oldVersion,
      stores: copyStores(opened.stores),
    };
    opened.upgrade = upgrade;
    state.transaction = upgrade;
    await upgrade.whenStarted;
    const isStale = this.backend.database(opened.name)?.version !== oldVersion;
    if (isStale) upgrade.abort(null);
    if (upgrade.state !== "finished") {
      try {
        this.backend.run("UPDATE databases SET version = ? WHERE id = ?", [
          version,
          opened.id,
        ]);
        opened.version = version;
      } catch (error) {
        upgrade.abort(fail("UnknownError", String(error)));
      }
    }
    if (upgrade.state !== "finished") {
      state.readyState = "done";
      state.result = opened.shim;
      upgrade.state = "active";
      const event = new IDBVersionChangeEventShim("upgradeneeded", {
        oldVersion,
        newVersion: version,
      });
      state.shim.dispatchEvent(event);
      if (hasListenerFailed(event))
        upgrade.abort(
          fail("AbortError", "An upgradeneeded listener threw an exception."),
        );
      else upgrade.deactivateLater();
    }
    const outcome = await upgrade.finished.promise;
    opened.upgrade = null;
    state.transaction = null;
    if (isStale) return false;
    if (outcome === "abort" || opened.closePending) {
      opened.close();
      this.reject(state, fail("AbortError", "The upgrade was aborted."));
      return true;
    }
    this.finish(state, opened.shim, new EventShim("success"));
    return true;
  }

  private async openSteps(
    name: string,
    requested: number | undefined,
    shim: IDBOpenDBRequestShim,
  ): Promise<void> {
    const state = request(shim);
    let row: { id: number; version: number } | null;
    try {
      row = this.backend.database(name);
      if (row == null) {
        this.backend.run(
          "INSERT OR IGNORE INTO databases (name, version) VALUES (?, 0)",
          [name],
        );
        row = this.backend.database(name);
      }
    } catch (error) {
      this.reject(state, fail("UnknownError", String(error)));
      return;
    }
    if (row == null) return;
    const oldVersion = row.version;
    const version = requested ?? (oldVersion === 0 ? 1 : oldVersion);
    if (oldVersion > version) {
      this.reject(
        state,
        fail(
          "VersionError",
          `The requested version (${String(version)}) is less than the existing version (${String(oldVersion)}).`,
        ),
      );
      return;
    }
    const opened = new Connection(
      this,
      name,
      row.id,
      oldVersion,
      this.backend.stores(row.id),
    );
    if (oldVersion === version) {
      this.track(opened);
      this.finish(state, opened.shim, new EventShim("success"));
      return;
    }
    await this.closeOthers(name, shim, oldVersion, version);
    this.track(opened);
    if (await this.upgrade(state, opened, oldVersion, version)) return;
    opened.close();
    await this.openSteps(name, requested, shim);
  }

  enqueue(name: string, steps: () => Promise<void>): void {
    const previous = this.queues.get(name) ?? Promise.resolve();
    const next = (async (): Promise<void> => {
      await previous;
      await nextTask();
      try {
        await steps();
      } catch {}
    })();
    this.queues.set(name, next);
  }

  closeAll(): void {
    for (const connections of this.open.values())
      for (const connection of connections) connection.forceClose();
    this.backend.forget();
  }

  closed(state: Connection): void {
    this.open.get(state.name)?.delete(state);
    this.waiters = this.waiters.filter((waiter) => {
      if (waiter.connections.some((other) => !other.isClosed)) return true;
      waiter.resolve();
      return false;
    });
  }

  openDatabase(
    name: string,
    requested: number | undefined,
  ): IDBOpenDBRequestShim {
    const shim = new IDBOpenDBRequestShim(construct);
    this.enqueue(name, async () => this.openSteps(name, requested, shim));
    return shim;
  }

  deleteDatabase(name: string): IDBOpenDBRequestShim {
    const shim = new IDBOpenDBRequestShim(construct);
    const state = request(shim);
    this.enqueue(name, async () => {
      const row = this.backend.database(name);
      const oldVersion = row?.version ?? 0;
      if (row != null) {
        await this.closeOthers(name, shim, oldVersion, null);
        const removed = withResolvers<void>();
        const job: Job = {
          start: () => {
            try {
              this.backend.run("DELETE FROM databases WHERE id = ?", [row.id]);
              removed.resolve();
            } catch (error) {
              removed.reject(error);
            }
            this.scheduler.drop(job);
          },
        };
        this.scheduler.add(job);
        try {
          await removed.promise;
        } catch (error) {
          this.reject(state, fail("UnknownError", String(error)));
          return;
        }
      }
      this.finish(
        state,
        undefined,
        new IDBVersionChangeEventShim("success", {
          oldVersion,
          newVersion: null,
        }),
      );
    });
    return shim;
  }

  databases(): Array<IDBDatabaseInfo> {
    return this.backend
      .run(
        "SELECT name, version FROM databases WHERE version > 0 ORDER BY name",
      )
      .map(([name, version]) => ({
        name: String(name),
        version: Number(version),
      }));
  }
}

const factories = new WeakMap<object, Factory>();

function factory(shim: object): Factory {
  const state = factories.get(shim);
  if (state == null) throw new TypeError("Illegal invocation");
  return state;
}

function version(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number))
    throw new TypeError("The version must be a finite number.");
  const integer = Math.trunc(number);
  if (integer < 1 || integer > Number.MAX_SAFE_INTEGER)
    throw new TypeError("The version must be at least 1.");
  return integer;
}

class IDBFactoryShim {
  static {
    platformObject(this.prototype);
  }

  constructor(token: unknown, native?: NativeIndexedDB) {
    illegal(token);
    if (native != null) factories.set(this, new Factory(native));
  }

  open(name: string, requested?: number): IDBOpenDBRequestShim {
    if (arguments.length === 0)
      throw new TypeError("The name argument is required.");
    return factory(this).openDatabase(name, version(requested));
  }

  deleteDatabase(name: string): IDBOpenDBRequestShim {
    if (arguments.length === 0)
      throw new TypeError("The name argument is required.");
    return factory(this).deleteDatabase(name);
  }

  async databases(): Promise<Array<IDBDatabaseInfo>> {
    const state = factory(this);
    await nextTask();
    return state.databases();
  }

  cmp(first: unknown, second: unknown): number {
    if (arguments.length < 2) throw new TypeError("cmp takes two keys.");
    return compareKeys(requireKey(first), requireKey(second));
  }

  get [Symbol.toStringTag](): string {
    return "IDBFactory";
  }
}

export function closeDatabases(indexedDB: unknown): void {
  if (typeof indexedDB === "object" && indexedDB != null)
    factories.get(indexedDB)?.closeAll();
}

export function createIndexedDB(
  native: NativeIndexedDB,
): Record<string, unknown> {
  return {
    indexedDB: new IDBFactoryShim(construct, native),
    IDBFactory: IDBFactoryShim,
    IDBDatabase: IDBDatabaseShim,
    IDBTransaction: IDBTransactionShim,
    IDBObjectStore: IDBObjectStoreShim,
    IDBIndex: IDBIndexShim,
    IDBCursor: IDBCursorShim,
    IDBCursorWithValue: IDBCursorWithValueShim,
    IDBKeyRange: IDBKeyRangeShim,
    IDBRequest: IDBRequestShim,
    IDBOpenDBRequest: IDBOpenDBRequestShim,
    IDBVersionChangeEvent: IDBVersionChangeEventShim,
    DOMStringList: DOMStringListShim,
  };
}
