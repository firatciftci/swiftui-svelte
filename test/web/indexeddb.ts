import Dexie from "dexie";
import { deleteDB, openDB } from "idb";
import * as keyval from "idb-keyval";
import type { Case, Web } from "./suite.ts";
import { deep, delay, equal, ok, rejects, throws } from "./assert.ts";

type Factory = { indexedDB: IDBFactory; IDBKeyRange: typeof IDBKeyRange };

let counter = 0;

function unique(label: string): string {
  counter += 1;
  return `${label}-${Date.now().toString(36)}-${String(counter)}`;
}

function factory(web: Web): Factory {
  if (web.indexedDB == null || web.IDBKeyRange == null)
    throw new Error("This case needs the host's IndexedDB");
  return { indexedDB: web.indexedDB, IDBKeyRange: web.IDBKeyRange };
}

async function request<T>(pending: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    pending.onsuccess = () => resolve(pending.result);
    pending.onerror = () => reject(pending.error ?? new Error("failed"));
  });
}

async function finished(transaction: IDBTransaction): Promise<string> {
  return new Promise((resolve) => {
    transaction.oncomplete = () => resolve("complete");
    transaction.addEventListener("abort", () => resolve("abort"));
  });
}

async function open(
  { indexedDB }: Factory,
  name: string,
  version?: number,
  upgrade?: (database: IDBDatabase, event: IDBVersionChangeEvent) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(name, version);
    opening.onupgradeneeded = (event) => upgrade?.(opening.result, event);
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error ?? new Error("failed"));
  });
}

async function remove({ indexedDB }: Factory, name: string): Promise<void> {
  await request(indexedDB.deleteDatabase(name));
}

type Step = [key: IDBValidKey, primaryKey: IDBValidKey];

async function walk(
  source: IDBObjectStore | IDBIndex,
  query: IDBKeyRange | null,
  direction: IDBCursorDirection,
): Promise<Array<Step>> {
  return new Promise((resolve, reject) => {
    const steps = new Array<Step>();
    const cursor = source.openCursor(query, direction);
    cursor.onsuccess = () => {
      const current = cursor.result;
      if (current == null) {
        resolve(steps);
        return;
      }
      steps.push([current.key, current.primaryKey]);
      current.continue();
    };
    cursor.onerror = () => reject(cursor.error ?? new Error("failed"));
  });
}

type Person = { id: number; name: string; tags: Array<string>; email: string };

export const indexedDBCases: Array<Case> = [
  {
    name: "IndexedDB stores, indexes, and reads records across connections",
    run: async (web) => {
      const idb = factory(web);
      const name = unique("basics");
      const database = await open(idb, name, 1, (created, event) => {
        equal(event.oldVersion, 0);
        equal(event.newVersion, 1);
        const people = created.createObjectStore("people", { keyPath: "id" });
        people.createIndex("by-name", "name");
        people.createIndex("by-tag", "tags", { multiEntry: true });
        people.createIndex("by-email", "email", { unique: true });
      });
      deep([...database.objectStoreNames], ["people"]);
      equal(database.version, 1);
      const writing = database.transaction("people", "readwrite");
      const people = writing.objectStore("people");
      people.put({
        id: 2,
        name: "Ada",
        tags: ["math", "code", "math"],
        email: "ada@example.com",
      });
      people.put({
        id: 1,
        name: "Grace",
        tags: ["navy", "code"],
        email: "grace@example.com",
      });
      people.add({
        id: 3,
        name: "Ada",
        tags: [],
        email: "lovelace@example.com",
      });
      equal(await finished(writing), "complete");
      database.close();

      const reopened = await open(idb, name);
      const reading = reopened.transaction("people").objectStore("people");
      deep(await request(reading.get(1)), {
        id: 1,
        name: "Grace",
        tags: ["navy", "code"],
        email: "grace@example.com",
      });
      deep(await request(reading.getAllKeys()), [1, 2, 3]);
      equal(await request(reading.count()), 3);
      const named = (await request(
        reading.index("by-name").getAll("Ada"),
      )) as Array<Person>;
      deep(
        named.map((person) => person.id),
        [2, 3],
      );
      deep(await request(reading.index("by-tag").getAllKeys("code")), [1, 2]);
      equal(await request(reading.index("by-tag").count("math")), 1);
      equal(
        await request(reading.index("by-email").getKey("ada@example.com")),
        2,
      );
      deep(
        await request(
          reading.getAllKeys(idb.IDBKeyRange.bound(1, 3, false, true)),
        ),
        [1, 2],
      );
      deep(await request(reading.getAllKeys(null, 2)), [1, 2]);
      equal(await request(reading.get(99)), undefined);
      reopened.close();
      await remove(idb, name);
    },
  },
  {
    name: "IndexedDB compares and validates keys like browsers",
    run: (web) => {
      const { indexedDB, IDBKeyRange } = factory(web);
      const ordered: Array<IDBValidKey> = [
        -Infinity,
        -1,
        0,
        1.5,
        Infinity,
        new Date(0),
        new Date(1),
        "",
        "\0",
        "a",
        "a\0",
        "ab",
        "b",
        "\u{10000}",
        "￿",
        new Uint8Array([]).buffer,
        new Uint8Array([0]).buffer,
        new Uint8Array([0, 0]).buffer,
        new Uint8Array([1]).buffer,
        [],
        [-1],
        [0],
        [0, 0],
        ["a"],
        [[]],
      ];
      for (const [index, lower] of ordered.entries()) {
        const later = ordered.slice(index + 1);
        for (const upper of later) {
          equal(indexedDB.cmp(lower, upper), -1, `${String(index)} < later`);
          equal(indexedDB.cmp(upper, lower), 1, `later > ${String(index)}`);
        }
      }
      equal(indexedDB.cmp(0, -0), 0);
      equal(indexedDB.cmp([1, "a"], [1, "a"]), 0);
      equal(
        indexedDB.cmp(new Uint8Array([1, 2]), new Uint8Array([1, 2]).buffer),
        0,
      );
      const cyclic = new Array<unknown>();
      cyclic.push(cyclic);
      const sparse = [1, , 3];
      for (const invalid of [
        NaN,
        undefined,
        null,
        {},
        true,
        new Date(NaN),
        [NaN],
        [{}],
        sparse,
        cyclic,
      ])
        throws(() => indexedDB.cmp(invalid, 0), "DataError");

      const range = IDBKeyRange.bound("a", "c", true, false);
      equal(range.includes("a"), false);
      equal(range.includes("b"), true);
      equal(range.includes("c"), true);
      equal(range.lowerOpen, true);
      equal(range.upperOpen, false);
      deep(IDBKeyRange.only([1, "x"]).lower, [1, "x"]);
      equal(IDBKeyRange.lowerBound(1, true).upper, undefined);
      equal(IDBKeyRange.upperBound(1).lower, undefined);
      throws(() => IDBKeyRange.bound(2, 1), "DataError");
      throws(() => IDBKeyRange.bound(1, 1, true, false), "DataError");
      throws(() => IDBKeyRange.only({}), "DataError");
    },
  },
  {
    name: "IndexedDB cursors walk stores and indexes in every direction",
    run: async (web) => {
      const idb = factory(web);
      const { IDBKeyRange } = idb;
      const name = unique("cursors");
      const database = await open(idb, name, 1, (created) => {
        created.createObjectStore("items").createIndex("by-group", "group");
      });
      const writing = database.transaction("items", "readwrite");
      const items = writing.objectStore("items");
      for (const [key, group] of [
        [1, "b"],
        [2, "a"],
        [3, "b"],
        [4, "c"],
        [5, "a"],
      ] as const)
        items.put({ group, n: key }, key);
      equal(await finished(writing), "complete");

      const reading = database.transaction("items").objectStore("items");
      const byGroup = reading.index("by-group");
      deep(await walk(reading, null, "next"), [
        [1, 1],
        [2, 2],
        [3, 3],
        [4, 4],
        [5, 5],
      ]);
      deep(await walk(reading, IDBKeyRange.bound(2, 4), "prev"), [
        [4, 4],
        [3, 3],
        [2, 2],
      ]);
      deep(await walk(byGroup, null, "next"), [
        ["a", 2],
        ["a", 5],
        ["b", 1],
        ["b", 3],
        ["c", 4],
      ]);
      deep(await walk(byGroup, null, "nextunique"), [
        ["a", 2],
        ["b", 1],
        ["c", 4],
      ]);
      deep(await walk(byGroup, null, "prev"), [
        ["c", 4],
        ["b", 3],
        ["b", 1],
        ["a", 5],
        ["a", 2],
      ]);
      deep(await walk(byGroup, null, "prevunique"), [
        ["c", 4],
        ["b", 1],
        ["a", 2],
      ]);
      deep(await walk(byGroup, IDBKeyRange.only("b"), "next"), [
        ["b", 1],
        ["b", 3],
      ]);

      const jumps = await new Promise<Array<Step>>((resolve) => {
        const steps = new Array<Step>();
        const moves: Array<(cursor: IDBCursorWithValue) => void> = [
          (cursor) => cursor.continue("b"),
          (cursor) => cursor.continuePrimaryKey("b", 3),
          (cursor) => cursor.advance(1),
          (cursor) => {
            cursor.continue();
            throws(() => cursor.continue(), "InvalidStateError");
          },
        ];
        const opened = byGroup.openCursor();
        opened.onsuccess = () => {
          const cursor = opened.result;
          if (cursor == null) {
            resolve(steps);
            return;
          }
          steps.push([cursor.key, cursor.primaryKey]);
          moves.shift()?.(cursor);
        };
      });
      deep(jumps, [
        ["a", 2],
        ["b", 1],
        ["b", 3],
        ["c", 4],
      ]);

      const keysOnly = await request(reading.openKeyCursor());
      ok(
        keysOnly != null && !("value" in keysOnly),
        "a key cursor has no value",
      );

      const editing = database.transaction("items", "readwrite");
      const edited = editing.objectStore("items");
      const updating = edited.openCursor();
      updating.onsuccess = () => {
        const cursor = updating.result;
        if (cursor == null) return;
        if (cursor.primaryKey === 2) cursor.update({ group: "z", n: 2 });
        else if (cursor.primaryKey === 3) cursor.delete();
        cursor.continue();
      };
      equal(await finished(editing), "complete");
      const after = database.transaction("items").objectStore("items");
      deep(await request(after.index("by-group").getAllKeys("z")), [2]);
      deep(await request(after.getAllKeys()), [1, 2, 4, 5]);
      database.close();
      await remove(idb, name);
    },
  },
  {
    name: "IndexedDB transactions commit, abort, and stay active across promise continuations",
    run: async (web) => {
      const idb = factory(web);
      const name = unique("transactions");
      const database = await open(idb, name, 1, (created) => {
        created
          .createObjectStore("s", { keyPath: "id" })
          .createIndex("by-code", "code", { unique: true });
      });

      const chained = database.transaction("s", "readwrite");
      const store = chained.objectStore("s");
      await request(store.put({ id: 1, code: "a" }));
      await Promise.resolve();
      await Promise.resolve();
      await request(store.put({ id: 2, code: "b" }));
      equal(await request(store.count()), 2);
      equal(await finished(chained), "complete");

      const late = database.transaction("s", "readwrite").objectStore("s");
      await delay(5);
      throws(
        () => late.put({ id: 9, code: "late" }),
        "TransactionInactiveError",
      );

      const aborted = database.transaction("s", "readwrite");
      aborted.objectStore("s").put({ id: 3, code: "c" });
      aborted.abort();
      equal(await finished(aborted), "abort");
      equal(aborted.error, null);

      const failing = database.transaction("s", "readwrite");
      const duplicate = failing.objectStore("s").add({ id: 1, code: "x" });
      let failure = "";
      duplicate.onerror = () => {
        failure = duplicate.error?.name ?? "";
      };
      failing.objectStore("s").put({ id: 4, code: "d" });
      equal(await finished(failing), "abort");
      equal(failure, "ConstraintError");
      equal(failing.error?.name, "ConstraintError");

      const tolerant = database.transaction("s", "readwrite");
      const clash = tolerant.objectStore("s").put({ id: 5, code: "a" });
      clash.onerror = (event) => event.preventDefault();
      tolerant.objectStore("s").put({ id: 6, code: "f" });
      equal(await finished(tolerant), "complete");
      equal(clash.error?.name, "ConstraintError");

      const order = new Array<string>();
      database.onerror = () => {
        order.push("database");
      };
      const bubbling = database.transaction("s", "readwrite");
      bubbling.onerror = () => {
        order.push("transaction");
      };
      const repeated = bubbling.objectStore("s").add({ id: 1, code: "q" });
      repeated.onerror = () => {
        order.push("request");
      };
      equal(await finished(bubbling), "abort");
      deep(order, ["request", "transaction", "database"]);
      database.onerror = null;

      const thrown = new Error("A listener failed on purpose");
      const handle = (event: Event): void => {
        if ((event as ErrorEvent).error === thrown) event.preventDefault();
      };
      addEventListener("error", handle);
      const throwing = database.transaction("s", "readwrite");
      const read = throwing.objectStore("s").get(1);
      read.onsuccess = () => {
        throw thrown;
      };
      throwing.objectStore("s").put({ id: 7, code: "g" });
      equal(await finished(throwing), "abort");
      removeEventListener("error", handle);
      equal(throwing.error?.name, "AbortError");

      const explicit = database.transaction("s", "readwrite");
      const committed = explicit.objectStore("s");
      committed.put({ id: 8, code: "h" });
      explicit.commit();
      throws(
        () => committed.put({ id: 10, code: "i" }),
        "TransactionInactiveError",
      );
      equal(await finished(explicit), "complete");

      deep(
        await request(database.transaction("s").objectStore("s").getAllKeys()),
        [1, 2, 6, 8],
      );
      throws(
        () => database.transaction("s").objectStore("s").put({ id: 11 }),
        "ReadOnlyError",
      );
      throws(() => database.transaction("missing"), "NotFoundError");
      throws(() => database.transaction([]), "InvalidAccessError");
      throws(() => database.createObjectStore("t"), "InvalidStateError");
      database.close();
      throws(() => database.transaction("s"), "InvalidStateError");
      await remove(idb, name);
    },
  },
  {
    name: "IndexedDB upgrades fire versionchange and blocked, and deleteDatabase removes data",
    run: async (web) => {
      const idb = factory(web);
      const name = unique("versions");
      const first = await open(idb, name, 1, (created) => {
        created.createObjectStore("a").put("kept", 1);
      });
      const second = await open(idb, name, 1);
      const events = new Array<string>();
      first.onversionchange = (event) => {
        events.push(
          `first ${String(event.oldVersion)} ${String(event.newVersion)}`,
        );
        first.close();
      };
      second.onversionchange = (event) => {
        events.push(
          `second ${String(event.oldVersion)} ${String(event.newVersion)}`,
        );
      };
      const upgrading = idb.indexedDB.open(name, 2);
      upgrading.onblocked = (event) => {
        events.push(
          `blocked ${String(event.oldVersion)} ${String(event.newVersion)}`,
        );
        second.close();
      };
      upgrading.onupgradeneeded = (event) => {
        events.push(
          `upgrade ${String(event.oldVersion)} ${String(event.newVersion)}`,
        );
        equal(upgrading.transaction?.mode, "versionchange");
        upgrading.result.createObjectStore("b");
        upgrading.result.deleteObjectStore("a");
      };
      const upgraded = await new Promise<IDBDatabase>((resolve, reject) => {
        upgrading.onsuccess = () => resolve(upgrading.result);
        upgrading.onerror = () =>
          reject(upgrading.error ?? new Error("failed"));
      });
      deep(events, ["first 1 2", "second 1 2", "blocked 1 2", "upgrade 1 2"]);
      deep([...upgraded.objectStoreNames], ["b"]);
      equal(upgraded.version, 2);
      equal(upgrading.transaction, null);
      await rejects(open(idb, name, 1), "VersionError");
      upgraded.close();

      const failing = idb.indexedDB.open(name, 3);
      failing.onupgradeneeded = () => {
        failing.result.createObjectStore("c");
        failing.transaction?.abort();
      };
      await rejects(
        new Promise((resolve, reject) => {
          failing.onsuccess = resolve;
          failing.onerror = () => reject(failing.error ?? new Error("failed"));
        }),
        "AbortError",
      );
      const current = await open(idb, name);
      equal(current.version, 2);
      deep([...current.objectStoreNames], ["b"]);
      const listed = await idb.indexedDB.databases();
      ok(listed.some((info) => info.name === name && info.version === 2));
      current.onversionchange = (event) => {
        events.push(
          `current ${String(event.oldVersion)} ${String(event.newVersion)}`,
        );
        current.close();
      };

      const deleting = idb.indexedDB.deleteDatabase(name);
      const deleted = await new Promise<IDBVersionChangeEvent>(
        (resolve, reject) => {
          deleting.onsuccess = (event) =>
            resolve(event as IDBVersionChangeEvent);
          deleting.onerror = () =>
            reject(deleting.error ?? new Error("failed"));
        },
      );
      equal(deleted.oldVersion, 2);
      equal(deleted.newVersion, null);
      equal(events.at(-1), "current 2 null");
      const after = await idb.indexedDB.databases();
      ok(after.every((info) => info.name !== name));

      const fresh = await open(idb, name, undefined, (_, event) => {
        events.push(`fresh ${String(event.oldVersion)}`);
      });
      equal(fresh.version, 1);
      deep([...fresh.objectStoreNames], []);
      equal(events.at(-1), "fresh 0");
      fresh.close();
      await remove(idb, name);
      throws(() => idb.indexedDB.open(name, 0), "TypeError");
    },
  },
  {
    name: "IndexedDB generates keys and injects them through key paths",
    run: async (web) => {
      const idb = factory(web);
      const name = unique("keys");
      const database = await open(idb, name, 1, (created) => {
        created.createObjectStore("nested", {
          keyPath: "meta.id",
          autoIncrement: true,
        });
        created.createObjectStore("plain", { autoIncrement: true });
        created.createObjectStore("compound", { keyPath: ["a", "b"] });
        throws(
          () => created.createObjectStore("bad", { keyPath: "a b" }),
          "SyntaxError",
        );
        throws(
          () =>
            created.createObjectStore("bad", {
              keyPath: ["a", "b"],
              autoIncrement: true,
            }),
          "InvalidAccessError",
        );
        throws(() => created.createObjectStore("plain"), "ConstraintError");
      });
      const writing = database.transaction(
        ["nested", "plain", "compound"],
        "readwrite",
      );
      const nested = writing.objectStore("nested");
      const plain = writing.objectStore("plain");
      const compound = writing.objectStore("compound");
      const keys = [
        nested.add({ name: "x" }),
        nested.put({ meta: { id: 10 }, name: "y" }),
        nested.add({ name: "z" }),
        plain.add("one"),
        plain.add("two", 5),
        plain.add("three"),
        plain.put("four", 2.5),
        plain.add("five"),
        compound.put({ a: 1, b: "z" }),
      ].map(async (pending) => request(pending));
      throws(() => compound.put({ a: 1 }), "DataError");
      throws(() => nested.put({ meta: 5 }), "DataError");
      throws(() => nested.put({ name: "w" }, 3), "DataError");
      throws(() => plain.put("bad", NaN), "DataError");
      throws(() => plain.put({ run: () => 1 }), "DataCloneError");
      deep(await Promise.all(keys), [1, 10, 11, 1, 5, 6, 2.5, 7, [1, "z"]]);
      equal(await finished(writing), "complete");
      const reading = database.transaction("nested").objectStore("nested");
      deep(await request(reading.get(1)), { name: "x", meta: { id: 1 } });
      database.close();
      await remove(idb, name);
    },
  },
  {
    name: "IndexedDB stores structured-clone values",
    run: async (web) => {
      const idb = factory(web);
      const name = unique("values");
      const database = await open(idb, name, 1, (created) => {
        created.createObjectStore("values");
      });
      const buffer = new Uint8Array([1, 2, 3, 4]).buffer;
      const shared = { label: "shared" };
      const cyclic: Record<string, unknown> = { name: "cyclic" };
      cyclic.self = cyclic;
      const sparse = [1, , 3];
      const value = {
        date: new Date(5),
        map: new Map([[1, shared]]),
        set: new Set([shared]),
        bytes: new Uint8Array(buffer, 1, 2),
        view: new DataView(buffer),
        floats: new Float64Array([0.5, -0]),
        pattern: /a+b/giu,
        big: 12_345_678_901_234_567_890n,
        negativeZero: -0,
        notANumber: NaN,
        lone: "\uD800x",
        text: "çğı🙂",
        sparse,
        error: new RangeError("bad"),
        cyclic,
        missing: undefined,
        empty: null,
        boxed: new Object(false) as unknown,
        blob: new web.Blob(["hello"], { type: "text/plain" }),
      };
      const writing = database.transaction("values", "readwrite");
      writing.objectStore("values").put(value, "value");
      equal(await finished(writing), "complete");
      const stored = (await request(
        database.transaction("values").objectStore("values").get("value"),
      )) as typeof value;
      equal(stored.date.getTime(), 5);
      ok(
        stored.map.get(1) === [...stored.set][0],
        "shared objects stay shared",
      );
      equal(stored.bytes.buffer, stored.view.buffer);
      deep([...stored.bytes], [2, 3]);
      ok(Object.is(stored.floats[1], -0), "-0 survives in a typed array");
      equal(stored.pattern.source, "a+b");
      equal(stored.pattern.flags, "giu");
      equal(stored.big, 12_345_678_901_234_567_890n);
      ok(Object.is(stored.negativeZero, -0), "-0 survives");
      ok(Number.isNaN(stored.notANumber), "NaN survives");
      equal(stored.lone, "\uD800x");
      equal(stored.text, "çğı🙂");
      equal(stored.sparse.length, 3);
      ok(!(1 in stored.sparse), "holes stay holes");
      ok(stored.error instanceof RangeError, "errors keep their type");
      equal(stored.error.message, "bad");
      equal(stored.cyclic.self, stored.cyclic);
      ok("missing" in stored, "undefined properties stay");
      equal(stored.empty, null);
      equal((stored.boxed as boolean).valueOf(), false);
      equal(stored.blob.type, "text/plain");
      equal(await stored.blob.text(), "hello");
      database.close();
      await remove(idb, name);
    },
  },
  {
    name: "idb-keyval, idb, and Dexie run unchanged on IndexedDB",
    run: async (web) => {
      const idb = factory(web);
      const store = keyval.createStore(unique("keyval"), "kv");
      await keyval.set("a", { n: 1 }, store);
      await keyval.setMany(
        [
          ["b", 2],
          ["c", 3],
        ],
        store,
      );
      deep(await keyval.get("a", store), { n: 1 });
      deep(await keyval.getMany(["b", "c", "z"], store), [2, 3, undefined]);
      await keyval.update("b", (old) => Number(old) + 1, store);
      equal(await keyval.get("b", store), 3);
      await keyval.del("c", store);
      deep(await keyval.keys(store), ["a", "b"]);
      deep(await keyval.values(store), [{ n: 1 }, 3]);
      await keyval.clear(store);
      deep(await keyval.entries(store), []);
      await keyval.set("default", 1);
      equal(await keyval.get("default"), 1);
      await keyval.del("default");

      const notesName = unique("idb");
      const notes = await openDB(notesName, 1, {
        upgrade(created) {
          created
            .createObjectStore("notes", { keyPath: "id", autoIncrement: true })
            .createIndex("by-day", "day");
        },
      });
      await notes.add("notes", { day: 2, text: "b" });
      await notes.add("notes", { day: 1, text: "a" });
      const writing = notes.transaction("notes", "readwrite");
      await Promise.all([
        writing.store.put({ id: 3, day: 1, text: "c" }),
        writing.done,
      ]);
      const dayOne = (await notes.getAllFromIndex(
        "notes",
        "by-day",
        1,
      )) as Array<{ text: string }>;
      deep(
        dayOne.map((note) => note.text),
        ["a", "c"],
      );
      const texts = new Array<string>();
      let cursor = await notes.transaction("notes").store.openCursor();
      while (cursor != null) {
        texts.push((cursor.value as { text: string }).text);
        cursor = await cursor.continue();
      }
      deep(texts, ["b", "a", "c"]);
      equal(await notes.count("notes"), 3);
      notes.close();
      await deleteDB(notesName);

      type Friend = {
        id?: number;
        name: string;
        age: number;
        tags: Array<string>;
        city?: string;
      };
      const options = {
        indexedDB: idb.indexedDB,
        IDBKeyRange: idb.IDBKeyRange,
      };
      const dexieName = unique("dexie");
      const first = new Dexie(dexieName, options);
      first
        .version(1)
        .stores({ friends: "++id, name, age, *tags, [name+age]" });
      const friends = first.table<Friend, number>("friends");
      await friends.bulkAdd([
        { name: "Ada", age: 36, tags: ["math"] },
        { name: "Alan", age: 41, tags: ["math", "code"] },
        { name: "Grace", age: 85, tags: ["code"] },
      ]);
      const older = await friends.where("age").above(40).sortBy("name");
      deep(
        older.map((friend) => friend.name),
        ["Alan", "Grace"],
      );
      deep(await friends.where("tags").equals("code").primaryKeys(), [2, 3]);
      const ada = await friends.where("[name+age]").equals(["Ada", 36]).first();
      equal(ada?.name, "Ada");
      const last = await friends.orderBy("name").reverse().limit(2).toArray();
      deep(
        last.map((friend) => friend.name),
        ["Grace", "Alan"],
      );
      await first.transaction("rw", friends, async () => {
        await friends.update(1, { age: 37 });
        await friends.delete(3);
      });
      equal(await friends.count(), 2);
      const updated = await friends.get(1);
      equal(updated?.age, 37);
      equal(
        await friends
          .where("name")
          .startsWithIgnoreCase("a")
          .modify({ tags: [] }),
        2,
      );
      first.close();

      const second = new Dexie(dexieName, options);
      second
        .version(1)
        .stores({ friends: "++id, name, age, *tags, [name+age]" });
      second
        .version(2)
        .stores({ friends: "++id, name, age, *tags, [name+age], city" })
        .upgrade(async (transaction) =>
          transaction
            .table<Friend, number>("friends")
            .toCollection()
            .modify((friend) => {
              friend.city = "London";
            }),
        );
      equal(
        await second
          .table<Friend, number>("friends")
          .where("city")
          .equals("London")
          .count(),
        2,
      );
      await second.delete();
    },
  },
];
