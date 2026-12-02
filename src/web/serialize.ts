import { blobBytes, BlobShim, FileShim } from "./blob.ts";
import { hasOwn, isWellFormed } from "./builtins.ts";
import { CryptoKeyShim, keyRecord, restoreKey } from "./crypto.ts";
import { DOMExceptionShim } from "./events.ts";

const UNDEFINED = 0;
const NULL = 1;
const TRUE = 2;
const FALSE = 3;
const NUMBER = 4;
const BIGINT = 5;
const STRING = 6;
const WIDE_STRING = 7;
const REFERENCE = 8;
const BOOLEAN_OBJECT = 9;
const NUMBER_OBJECT = 10;
const STRING_OBJECT = 11;
const BIGINT_OBJECT = 12;
const DATE = 13;
const REGEXP = 14;
const ARRAY_BUFFER = 15;
const VIEW = 16;
const MAP = 17;
const SET = 18;
const ARRAY = 19;
const OBJECT = 20;
const BLOB = 21;
const FILE = 22;
const ERROR = 23;
const DOM_EXCEPTION = 24;
const CRYPTO_KEY = 25;
const HOLE = 26;

const errorTypes: Record<string, ErrorConstructor> = {
  Error,
  EvalError,
  RangeError,
  ReferenceError,
  SyntaxError,
  TypeError,
  URIError,
};

type ViewConstructor = new (
  buffer: ArrayBuffer,
  byteOffset: number,
  length: number,
) => ArrayBufferView;

const codecs: { shared?: { encoder: TextEncoder; decoder: TextDecoder } } = {};

function codec(): { encoder: TextEncoder; decoder: TextDecoder } {
  codecs.shared ??= {
    encoder: new TextEncoder(),
    decoder: new TextDecoder("utf-8", { ignoreBOM: true }),
  };
  return codecs.shared;
}

class Writer {
  bytes = new Uint8Array(256);
  view = new DataView(this.bytes.buffer);
  length = 0;
  readonly memory = new Map<object, number>();

  reserve(count: number): void {
    if (this.length + count <= this.bytes.length) return;
    const grown = new Uint8Array(
      Math.max(this.bytes.length * 2, this.length + count),
    );
    grown.set(this.bytes.subarray(0, this.length));
    this.bytes = grown;
    this.view = new DataView(grown.buffer);
  }

  byte(value: number): void {
    this.reserve(1);
    this.bytes[this.length++] = value;
  }

  size(value: number): void {
    let rest = value;
    while (rest >= 0x80) {
      this.byte((rest % 0x80) | 0x80);
      rest = Math.floor(rest / 0x80);
    }
    this.byte(rest);
  }

  float(value: number): void {
    this.reserve(8);
    this.view.setFloat64(this.length, value, true);
    this.length += 8;
  }

  raw(bytes: Uint8Array): void {
    this.size(bytes.length);
    this.reserve(bytes.length);
    this.bytes.set(bytes, this.length);
    this.length += bytes.length;
  }

  text(value: string): void {
    if (isWellFormed(value)) {
      this.byte(STRING);
      this.raw(codec().encoder.encode(value));
      return;
    }
    this.byte(WIDE_STRING);
    this.size(value.length);
    this.reserve(value.length * 2);
    for (let index = 0; index < value.length; index++) {
      this.view.setUint16(this.length, value.charCodeAt(index), true);
      this.length += 2;
    }
  }

  properties(value: object, isSkipped?: (key: string) => boolean): void {
    const keys = Object.keys(value).filter((key) => isSkipped?.(key) !== true);
    this.size(keys.length);
    for (const key of keys) {
      this.text(key);
      this.value(Reflect.get(value, key));
    }
  }

  value(input: unknown): void {
    if (input === undefined) return this.byte(UNDEFINED);
    if (input === null) return this.byte(NULL);
    if (input === true) return this.byte(TRUE);
    if (input === false) return this.byte(FALSE);
    if (typeof input === "number") {
      this.byte(NUMBER);
      return this.float(input);
    }
    if (typeof input === "bigint") {
      this.byte(BIGINT);
      return this.text(input.toString());
    }
    if (typeof input === "string") return this.text(input);
    if (typeof input !== "object")
      throw new DOMExceptionShim(
        "The value could not be stored.",
        "DataCloneError",
      );
    const known = this.memory.get(input);
    if (known != null) {
      this.byte(REFERENCE);
      return this.size(known);
    }
    this.memory.set(input, this.memory.size);
    this.object(input);
  }

  object(input: object): void {
    if (input instanceof Boolean)
      return (
        this.byte(BOOLEAN_OBJECT), this.byte(input.valueOf() ? TRUE : FALSE)
      );
    if (input instanceof Number)
      return (this.byte(NUMBER_OBJECT), this.float(input.valueOf()));
    if (input instanceof String)
      return (this.byte(STRING_OBJECT), this.text(input.valueOf()));
    if (input instanceof BigInt)
      return (this.byte(BIGINT_OBJECT), this.text(input.valueOf().toString()));
    if (input instanceof Date)
      return (this.byte(DATE), this.float(input.getTime()));
    if (input instanceof RegExp)
      return (
        this.byte(REGEXP), this.text(input.source), this.text(input.flags)
      );
    if (input instanceof ArrayBuffer)
      return (this.byte(ARRAY_BUFFER), this.raw(new Uint8Array(input)));
    if (ArrayBuffer.isView(input)) {
      this.byte(VIEW);
      this.text(input.constructor.name);
      this.value(input.buffer);
      this.size(input.byteOffset);
      return this.size(
        input instanceof DataView
          ? input.byteLength
          : Number(Reflect.get(input, "length")),
      );
    }
    if (input instanceof Map) {
      this.byte(MAP);
      this.size(input.size);
      for (const [key, entry] of input) {
        this.value(key);
        this.value(entry);
      }
      return;
    }
    if (input instanceof Set) {
      this.byte(SET);
      this.size(input.size);
      for (const entry of input) this.value(entry);
      return;
    }
    if (input instanceof FileShim) {
      this.byte(FILE);
      this.text(input.name);
      this.text(input.type);
      this.float(input.lastModified);
      return this.raw(blobBytes(input));
    }
    if (input instanceof BlobShim)
      return (
        this.byte(BLOB), this.text(input.type), this.raw(blobBytes(input))
      );
    if (input instanceof CryptoKeyShim) {
      const { descriptor, material } = keyRecord(input);
      return (this.byte(CRYPTO_KEY), this.text(descriptor), this.raw(material));
    }
    if (input instanceof DOMExceptionShim)
      return (
        this.byte(DOM_EXCEPTION),
        this.text(input.name),
        this.text(input.message)
      );
    if (input instanceof Error) {
      this.byte(ERROR);
      this.text(input.name);
      this.text(input.message);
      this.value(input.stack);
      const hasCause = hasOwn(input, "cause");
      this.byte(hasCause ? TRUE : FALSE);
      if (hasCause) this.value(input.cause);
      return;
    }
    if (Array.isArray(input)) {
      this.byte(ARRAY);
      this.size(input.length);
      for (let index = 0; index < input.length; index++) {
        if (hasOwn(input, index)) this.value(input[index]);
        else this.byte(HOLE);
      }
      const isIndex = (key: string): boolean =>
        String(Number(key) >>> 0) === key && Number(key) < input.length;
      return this.properties(input, isIndex);
    }
    this.byte(OBJECT);
    this.properties(input);
  }
}

export function serialize(value: unknown): Uint8Array<ArrayBuffer> {
  const writer = new Writer();
  writer.value(value);
  return writer.bytes.slice(0, writer.length);
}

class Reader {
  offset = 0;
  readonly view: DataView;
  readonly memory = new Array<unknown>();

  readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  size(): number {
    let value = 0;
    let scale = 1;
    for (;;) {
      const byte = this.bytes[this.offset++]!;
      value += (byte & 0x7f) * scale;
      if (byte < 0x80) return value;
      scale *= 0x80;
    }
  }

  float(): number {
    const value = this.view.getFloat64(this.offset, true);
    this.offset += 8;
    return value;
  }

  raw(): Uint8Array<ArrayBuffer> {
    const length = this.size();
    const bytes = this.bytes.slice(this.offset, this.offset + length);
    this.offset += length;
    return bytes;
  }

  text(): string {
    const tag = this.bytes[this.offset++];
    if (tag === STRING) return codec().decoder.decode(this.raw());
    const length = this.size();
    let text = "";
    for (let index = 0; index < length; index++) {
      text += String.fromCharCode(this.view.getUint16(this.offset, true));
      this.offset += 2;
    }
    return text;
  }

  remember<T>(value: T): T {
    this.memory.push(value);
    return value;
  }

  properties(into: object): void {
    const count = this.size();
    for (let index = 0; index < count; index++) {
      const key = this.text();
      Object.defineProperty(into, key, {
        value: this.value(),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }

  value(): unknown {
    const tag = this.bytes[this.offset]!;
    switch (tag) {
      case UNDEFINED: {
        this.offset++;
        return undefined;
      }
      case NULL: {
        this.offset++;
        return null;
      }
      case TRUE: {
        this.offset++;
        return true;
      }
      case FALSE: {
        this.offset++;
        return false;
      }
      case NUMBER: {
        this.offset++;
        return this.float();
      }
      case BIGINT: {
        this.offset++;
        return BigInt(this.text());
      }
      case STRING:
      case WIDE_STRING: {
        return this.text();
      }
      case REFERENCE: {
        this.offset++;
        return this.memory[this.size()];
      }
      default: {
        this.offset++;
        return this.object(tag);
      }
    }
  }

  object(tag: number): unknown {
    switch (tag) {
      case BOOLEAN_OBJECT: {
        return this.remember(new Object(this.bytes[this.offset++] === TRUE));
      }
      case NUMBER_OBJECT: {
        return this.remember(new Object(this.float()));
      }
      case STRING_OBJECT: {
        return this.remember(new Object(this.text()));
      }
      case BIGINT_OBJECT: {
        return this.remember(new Object(BigInt(this.text())));
      }
      case DATE: {
        return this.remember(new Date(this.float()));
      }
      case REGEXP: {
        const source = this.text();
        return this.remember(new RegExp(source, this.text()));
      }
      case ARRAY_BUFFER: {
        return this.remember(this.raw().buffer);
      }
      case VIEW: {
        const slot = this.memory.length;
        this.memory.push(undefined);
        const name = this.text();
        const buffer = this.value() as ArrayBuffer;
        const byteOffset = this.size();
        const length = this.size();
        const View = (
          name === "DataView" ? DataView : Reflect.get(globalThis, name)
        ) as ViewConstructor;
        const view = new View(buffer, byteOffset, length);
        this.memory[slot] = view;
        return view;
      }
      case MAP: {
        const map = this.remember(new Map<unknown, unknown>());
        const count = this.size();
        for (let index = 0; index < count; index++)
          map.set(this.value(), this.value());
        return map;
      }
      case SET: {
        const set = this.remember(new Set<unknown>());
        const count = this.size();
        for (let index = 0; index < count; index++) set.add(this.value());
        return set;
      }
      case FILE: {
        const name = this.text();
        const type = this.text();
        const lastModified = this.float();
        return this.remember(
          new FileShim([this.raw()], name, { type, lastModified }),
        );
      }
      case BLOB: {
        const type = this.text();
        return this.remember(new BlobShim([this.raw()], { type }));
      }
      case CRYPTO_KEY: {
        const descriptor = this.text();
        return this.remember(restoreKey(descriptor, this.raw()));
      }
      case DOM_EXCEPTION: {
        const name = this.text();
        return this.remember(new DOMExceptionShim(this.text(), name));
      }
      case ERROR: {
        const name = this.text();
        const ErrorType = errorTypes[name] ?? Error;
        const error = this.remember(new ErrorType(this.text()));
        const stack = this.value();
        if (typeof stack === "string")
          Object.defineProperty(error, "stack", {
            value: stack,
            writable: true,
            configurable: true,
          });
        if (this.bytes[this.offset++] === TRUE)
          Object.defineProperty(error, "cause", {
            value: this.value(),
            writable: true,
            configurable: true,
          });
        return error;
      }
      case ARRAY: {
        const length = this.size();
        const array = this.remember<Array<unknown>>([]);
        array.length = length;
        for (let index = 0; index < length; index++) {
          if (this.bytes[this.offset] === HOLE) this.offset++;
          else array[index] = this.value();
        }
        this.properties(array);
        return array;
      }
      default: {
        const object = this.remember<Record<string, unknown>>({});
        this.properties(object);
        return object;
      }
    }
  }
}

export function deserialize(bytes: Uint8Array): unknown {
  return new Reader(bytes).value();
}
