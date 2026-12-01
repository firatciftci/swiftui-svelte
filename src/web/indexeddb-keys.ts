import { BlobShim, FileShim } from "./blob.ts";
import { DOMExceptionShim } from "./events.ts";
import { platformObject } from "./platform.ts";

export type Key = number | string | Date | ArrayBuffer | Array<Key>;
export type EncodedKey = Uint8Array<ArrayBuffer>;
export type KeyPath = string | Array<string>;

const NUMBER = 0x10;
const DATE = 0x20;
const STRING = 0x30;
const BINARY = 0x40;
const ARRAY = 0x50;

class KeyWriter {
  bytes = new Uint8Array(32);
  length = 0;

  reserve(count: number): void {
    if (this.length + count <= this.bytes.length) return;
    const grown = new Uint8Array(
      Math.max(this.bytes.length * 2, this.length + count),
    );
    grown.set(this.bytes.subarray(0, this.length));
    this.bytes = grown;
  }

  byte(value: number): void {
    this.reserve(1);
    this.bytes[this.length++] = value;
  }

  escaped(value: number): void {
    if (value === 0) {
      this.byte(0);
      this.byte(0xff);
    } else this.byte(value);
  }

  end(): void {
    this.byte(0);
    this.byte(1);
  }

  number(tag: number, value: number): void {
    this.byte(tag);
    this.reserve(8);
    const view = new DataView(this.bytes.buffer, this.length, 8);
    view.setFloat64(0, value === 0 ? 0 : value);
    if (this.bytes[this.length]! & 0x80)
      for (let index = 0; index < 8; index++)
        this.bytes[this.length + index] =
          ~this.bytes[this.length + index]! & 0xff;
    else this.bytes[this.length] = this.bytes[this.length]! | 0x80;
    this.length += 8;
  }

  finish(): EncodedKey {
    return this.bytes.slice(0, this.length);
  }
}

function binaryBytes(value: unknown): Uint8Array | null {
  if (value instanceof ArrayBuffer)
    return value.detached ? null : new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    if (value.buffer instanceof ArrayBuffer && value.buffer.detached)
      return null;
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

function write(input: unknown, writer: KeyWriter, seen: Set<object>): boolean {
  if (typeof input === "number") {
    if (Number.isNaN(input)) return false;
    writer.number(NUMBER, input);
    return true;
  }
  if (typeof input === "string") {
    writer.byte(STRING);
    for (let index = 0; index < input.length; index++) {
      const unit = input.charCodeAt(index);
      writer.escaped(unit >> 8);
      writer.escaped(unit & 0xff);
    }
    writer.end();
    return true;
  }
  if (input instanceof Date) {
    const time = input.getTime();
    if (Number.isNaN(time)) return false;
    writer.number(DATE, time);
    return true;
  }
  const binary = binaryBytes(input);
  if (binary != null) {
    writer.byte(BINARY);
    for (const byte of binary) writer.escaped(byte);
    writer.end();
    return true;
  }
  if (!Array.isArray(input) || seen.has(input)) return false;
  seen.add(input);
  writer.byte(ARRAY);
  const { length } = input;
  for (let index = 0; index < length; index++) {
    if (!Object.hasOwn(input, index) || !write(input[index], writer, seen))
      return false;
  }
  seen.delete(input);
  writer.byte(0);
  return true;
}

export function encodeKey(input: unknown): EncodedKey | null {
  const writer = new KeyWriter();
  return write(input, writer, new Set()) ? writer.finish() : null;
}

export function requireKey(input: unknown): EncodedKey {
  const key = encodeKey(input);
  if (key == null)
    throw new DOMExceptionShim(
      "The parameter is not a valid key.",
      "DataError",
    );
  return key;
}

class KeyReader {
  offset = 0;
  readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
  }

  escapedRun(): Array<number> {
    const values = new Array<number>();
    const { bytes } = this;
    for (;;) {
      const byte = bytes[this.offset++]!;
      if (byte !== 0) {
        values.push(byte);
        continue;
      }
      if (bytes[this.offset++] === 1) return values;
      values.push(0);
    }
  }

  number(): number {
    const raw = this.bytes.slice(this.offset, this.offset + 8);
    this.offset += 8;
    if (raw[0]! & 0x80) raw[0] = raw[0]! & 0x7f;
    else
      for (let index = 0; index < 8; index++) raw[index] = ~raw[index]! & 0xff;
    return new DataView(raw.buffer).getFloat64(0);
  }

  key(): Key {
    const tag = this.bytes[this.offset++];
    if (tag === NUMBER) return this.number();
    if (tag === DATE) return new Date(this.number());
    if (tag === STRING) {
      const values = this.escapedRun();
      const units = new Uint16Array(values.length / 2);
      for (let index = 0; index < units.length; index++)
        units[index] = (values[index * 2]! << 8) | values[index * 2 + 1]!;
      let text = "";
      for (let start = 0; start < units.length; start += 4096)
        text += String.fromCharCode(...units.subarray(start, start + 4096));
      return text;
    }
    if (tag === BINARY) return new Uint8Array(this.escapedRun()).buffer;
    const items = new Array<Key>();
    while (this.bytes[this.offset] !== 0) items.push(this.key());
    this.offset++;
    return items;
  }
}

export function decodeKey(bytes: Uint8Array): Key {
  return new KeyReader(bytes).key();
}

export function compareKeys(left: Uint8Array, right: Uint8Array): number {
  const index = left.findIndex((byte, position) => byte !== right[position]);
  if (index === -1) return left.length === right.length ? 0 : -1;
  if (index === right.length) return 1;
  return left[index]! < right[index]! ? -1 : 1;
}

const identifier = /^[\p{ID_Start}$_][\p{ID_Continue}$\u200C\u200D]*$/u;

function isValidPath(path: string): boolean {
  return path === "" || path.split(".").every((part) => identifier.test(part));
}

export function toKeyPath(input: unknown): KeyPath | null {
  if (input == null) return null;
  if (
    typeof input === "object" &&
    typeof Reflect.get(input, Symbol.iterator) === "function"
  ) {
    const list = Array.from(input as Iterable<unknown>, String);
    if (list.length === 0 || list.some((part) => !isValidPath(part)))
      throw new DOMExceptionShim(
        "The keyPath argument contains an invalid key path.",
        "SyntaxError",
      );
    return list;
  }
  const path = String(input);
  if (!isValidPath(path))
    throw new DOMExceptionShim(
      "The keyPath argument contains an invalid key path.",
      "SyntaxError",
    );
  return path;
}

export const failure = Symbol("failure");

function evaluatePath(value: unknown, path: string): unknown {
  if (path === "") return value;
  let current = value;
  for (const part of path.split(".")) {
    if (
      (part === "length" &&
        (typeof current === "string" || Array.isArray(current))) ||
      ((part === "size" || part === "type") && current instanceof BlobShim) ||
      ((part === "name" || part === "lastModified") &&
        current instanceof FileShim)
    )
      current = Reflect.get(new Object(current), part);
    else {
      if (
        typeof current !== "object" ||
        current == null ||
        !Object.hasOwn(current, part)
      )
        return failure;
      current = Reflect.get(current, part);
      if (current === undefined) return failure;
    }
  }
  return current;
}

export function evaluate(value: unknown, path: KeyPath): unknown {
  if (typeof path === "string") return evaluatePath(value, path);
  const values = new Array<unknown>();
  for (const part of path) {
    const result = evaluatePath(value, part);
    if (result === failure) return failure;
    values.push(result);
  }
  return values;
}

export function extractKeys(
  value: unknown,
  path: KeyPath,
  isMultiEntry: boolean,
): Array<EncodedKey> {
  const result = evaluate(value, path);
  if (result === failure) return [];
  if (!isMultiEntry || !Array.isArray(result)) {
    const key = encodeKey(result);
    return key == null ? [] : [key];
  }
  const keys = new Array<EncodedKey>();
  const seen = new Set<string>();
  const entries = new Set(result);
  for (const entry of entries) {
    const key = encodeKey(entry);
    if (key == null) continue;
    const text = key.join(",");
    if (seen.has(text)) continue;
    seen.add(text);
    keys.push(key);
  }
  return keys;
}

export function canInject(value: unknown, path: string): boolean {
  const parts = path.split(".");
  parts.pop();
  let current = value;
  for (const part of parts) {
    if (typeof current !== "object" || current == null) return false;
    if (!Object.hasOwn(current, part)) return true;
    current = Reflect.get(current, part);
  }
  return typeof current === "object" && current != null;
}

export function inject(value: unknown, path: string, key: Key): void {
  const parts = path.split(".");
  const last = parts.pop() ?? "";
  let current = value as Record<string, unknown>;
  for (const part of parts) {
    if (!Object.hasOwn(current, part))
      Object.defineProperty(current, part, {
        value: {},
        writable: true,
        enumerable: true,
        configurable: true,
      });
    current = current[part] as Record<string, unknown>;
  }
  Object.defineProperty(current, last, {
    value: key,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}

type RangeSlot = {
  lower: EncodedKey | null;
  upper: EncodedKey | null;
  lowerOpen: boolean;
  upperOpen: boolean;
};

const ranges = new WeakMap<object, RangeSlot>();
const construct = Symbol("construct");

function rangeSlot(range: object): RangeSlot {
  const slot = ranges.get(range);
  if (slot == null) throw new TypeError("Illegal invocation");
  return slot;
}

export class IDBKeyRangeShim {
  static {
    platformObject(this.prototype);
  }

  static only(value: unknown): IDBKeyRangeShim {
    const key = requireKey(value);
    return new IDBKeyRangeShim(construct, {
      lower: key,
      upper: key,
      lowerOpen: false,
      upperOpen: false,
    });
  }

  static lowerBound(lower: unknown, open = false): IDBKeyRangeShim {
    return new IDBKeyRangeShim(construct, {
      lower: requireKey(lower),
      upper: null,
      lowerOpen: open,
      upperOpen: true,
    });
  }

  static upperBound(upper: unknown, open = false): IDBKeyRangeShim {
    return new IDBKeyRangeShim(construct, {
      lower: null,
      upper: requireKey(upper),
      lowerOpen: true,
      upperOpen: open,
    });
  }

  static bound(
    lower: unknown,
    upper: unknown,
    lowerOpen = false,
    upperOpen = false,
  ): IDBKeyRangeShim {
    const low = requireKey(lower);
    const high = requireKey(upper);
    const order = compareKeys(low, high);
    if (order > 0 || (order === 0 && (lowerOpen || upperOpen)))
      throw new DOMExceptionShim(
        "The lower key is greater than the upper key.",
        "DataError",
      );
    return new IDBKeyRangeShim(construct, {
      lower: low,
      upper: high,
      lowerOpen,
      upperOpen,
    });
  }

  constructor(token?: typeof construct, slot?: RangeSlot) {
    if (token !== construct || slot == null)
      throw new TypeError("Illegal constructor");
    ranges.set(this, slot);
  }

  get lower(): Key | undefined {
    const { lower } = rangeSlot(this);
    return lower == null ? undefined : decodeKey(lower);
  }

  get upper(): Key | undefined {
    const { upper } = rangeSlot(this);
    return upper == null ? undefined : decodeKey(upper);
  }

  get lowerOpen(): boolean {
    return rangeSlot(this).lowerOpen;
  }

  get upperOpen(): boolean {
    return rangeSlot(this).upperOpen;
  }

  includes(key: unknown): boolean {
    return rangeIncludes(rangeSlot(this), requireKey(key));
  }

  get [Symbol.toStringTag](): string {
    return "IDBKeyRange";
  }
}

export type Range = RangeSlot;

const unbounded: Range = {
  lower: null,
  upper: null,
  lowerOpen: true,
  upperOpen: true,
};

function rangeIncludes(range: Range, key: EncodedKey): boolean {
  if (range.lower != null) {
    const order = compareKeys(range.lower, key);
    if (order > 0 || (order === 0 && range.lowerOpen)) return false;
  }
  if (range.upper != null) {
    const order = compareKeys(range.upper, key);
    if (order < 0 || (order === 0 && range.upperOpen)) return false;
  }
  return true;
}

export function toRange(query: unknown, isNullAllowed = true): Range {
  if (query instanceof IDBKeyRangeShim) return rangeSlot(query);
  if (query == null) {
    if (isNullAllowed) return unbounded;
    throw new DOMExceptionShim("No key or key range specified.", "DataError");
  }
  const key = requireKey(query);
  return { lower: key, upper: key, lowerOpen: false, upperOpen: false };
}
