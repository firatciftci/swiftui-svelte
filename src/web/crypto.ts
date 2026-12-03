import { isDetached } from "./builtins.ts";
import { bytesOf } from "./encoding.ts";
import { DOMExceptionShim } from "./events.ts";
import { platformObject } from "./platform.ts";

export type NativeSubtle = (
  request: string,
  buffers: Array<Uint8Array<ArrayBuffer>>,
  materials: Array<Uint8Array<ArrayBuffer>>,
  done: (
    failure: string | null,
    result: string | null,
    outputs: Array<Uint8Array<ArrayBuffer>>,
  ) => void,
) => void;

export type NativeCryptoBridge = {
  fill: (bytes: Uint8Array<ArrayBuffer>) => void;
  subtle: NativeSubtle;
};

type KeyDescriptor = {
  type: KeyType;
  extractable: boolean;
  algorithm: Record<string, unknown>;
  usages: Array<KeyUsage>;
};

type KeySlot = {
  descriptor: KeyDescriptor;
  material: Uint8Array<ArrayBuffer>;
  algorithm: KeyAlgorithm;
  usages: Array<KeyUsage>;
};

const integerArrays = [
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  BigInt64Array,
  BigUint64Array,
];

const slots = new WeakMap<object, KeySlot>();
const construct = Symbol("construct");

function slot(key: object): KeySlot {
  const found = slots.get(key);
  if (found == null) throw new TypeError("Illegal invocation");
  return found;
}

export class CryptoKeyShim {
  constructor(token?: typeof construct) {
    if (token !== construct) throw new TypeError("Illegal constructor");
  }

  get type(): KeyType {
    return slot(this).descriptor.type;
  }

  get extractable(): boolean {
    return slot(this).descriptor.extractable;
  }

  get algorithm(): KeyAlgorithm {
    return slot(this).algorithm;
  }

  get usages(): Array<KeyUsage> {
    return slot(this).usages;
  }

  get [Symbol.toStringTag](): string {
    return "CryptoKey";
  }
}

function createKey(
  descriptor: KeyDescriptor,
  material: Uint8Array<ArrayBuffer>,
): CryptoKeyShim {
  const key = new CryptoKeyShim(construct);
  const algorithm: KeyAlgorithm & Record<string, unknown> = {
    ...descriptor.algorithm,
    name: String(descriptor.algorithm.name),
  };
  const { hash, publicExponent } = algorithm;
  if (typeof hash === "object") algorithm.hash = { ...hash };
  if (Array.isArray(publicExponent))
    algorithm.publicExponent = Uint8Array.from(publicExponent as Array<number>);
  slots.set(key, {
    descriptor,
    material,
    algorithm,
    usages: [...descriptor.usages],
  });
  return key;
}

export function cloneKey(key: CryptoKeyShim): CryptoKeyShim {
  const { descriptor, material } = slot(key);
  return createKey(descriptor, material);
}

export function keyRecord(key: CryptoKeyShim): {
  descriptor: string;
  material: Uint8Array<ArrayBuffer>;
} {
  const { descriptor, material } = slot(key);
  return { descriptor: JSON.stringify(descriptor), material };
}

export function restoreKey(
  descriptor: string,
  material: Uint8Array<ArrayBuffer>,
): CryptoKeyShim {
  return createKey(JSON.parse(descriptor) as KeyDescriptor, material);
}

type Encoded = {
  buffers: Array<Uint8Array<ArrayBuffer>>;
  materials: Array<Uint8Array<ArrayBuffer>>;
  keys: Array<KeyDescriptor>;
};

function enforceRange(value: unknown): number {
  const number = Math.trunc(Number(value));
  if (!Number.isFinite(number) || number < 0 || number > 0xff_ff_ff_ff)
    throw new TypeError("The length is out of range.");
  return number;
}

function isShared(value: unknown): value is SharedArrayBuffer {
  return Object.prototype.toString.call(value) === "[object SharedArrayBuffer]";
}

function encode(value: unknown, into: Encoded): unknown {
  if (value instanceof CryptoKeyShim) {
    const { descriptor, material } = slot(value);
    into.keys.push(descriptor);
    into.materials.push(material);
    return { $key: into.keys.length - 1 };
  }
  if (
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value) ||
    isShared(value)
  ) {
    const buffer = ArrayBuffer.isView(value) ? value.buffer : value;
    if (isShared(buffer))
      throw new TypeError("crypto.subtle doesn't take a SharedArrayBuffer.");
    into.buffers.push(
      isDetached(buffer) ? new Uint8Array() : new Uint8Array(bytesOf(value)),
    );
    return { $buffer: into.buffers.length - 1 };
  }
  if (Array.isArray(value)) return value.map((item) => encode(item, into));
  if (typeof value !== "object" || value == null) return value;
  const entries = new Array<[string, unknown]>();
  for (const name in value)
    entries.push([name, encode(Reflect.get(value, name), into)]);
  return Object.fromEntries(entries);
}

function decode(
  value: unknown,
  outputs: Array<Uint8Array<ArrayBuffer>>,
): unknown {
  if (typeof value !== "object" || value == null || Array.isArray(value))
    return value;
  const output = (index: unknown): Uint8Array<ArrayBuffer> =>
    outputs[Number(index)] ?? new Uint8Array();
  if ("$buffer" in value) return output(value.$buffer).buffer;
  if ("$key" in value && "$material" in value)
    return createKey(value.$key as KeyDescriptor, output(value.$material));
  if ("publicKey" in value && "privateKey" in value)
    return {
      publicKey: decode(value.publicKey, outputs),
      privateKey: decode(value.privateKey, outputs),
    };
  return value;
}

function failure(json: string): Error {
  const { name, message } = JSON.parse(json) as {
    name: string;
    message: string;
  };
  return name === "TypeError"
    ? new TypeError(message)
    : new DOMExceptionShim(message, name);
}

type UUID = `${string}-${string}-${string}-${string}-${string}`;

type HostCrypto = {
  getRandomValues: <T extends ArrayBufferView | null>(array: T) => T;
  randomUUID: () => UUID;
  subtle: SubtleCrypto;
};

export function createCrypto(native: NativeCryptoBridge): HostCrypto {
  const getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
    if (
      array == null ||
      integerArrays.every((type) => !(array instanceof type))
    ) {
      throw new DOMExceptionShim(
        "The data argument must be an integer-type TypedArray",
        "TypeMismatchError",
      );
    }
    if (array.byteLength > 65_536) {
      throw new DOMExceptionShim(
        `The ArrayBufferView's byte length (${String(array.byteLength)}) exceeds the number of bytes of entropy available via this API (65536)`,
        "QuotaExceededError",
      );
    }
    native.fill(
      new Uint8Array(
        array.buffer as ArrayBuffer,
        array.byteOffset,
        array.byteLength,
      ),
    );
    return array;
  };

  const randomUUID = (): UUID => {
    const bytes = getRandomValues(new Uint8Array(16));
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };

  const forward =
    (method: string) =>
    async (...args: Array<unknown>): Promise<never> => {
      const into: Encoded = { buffers: [], materials: [], keys: [] };
      const encoded: Array<unknown> = [];
      if (method === "deriveBits" && args[2] != null)
        args[2] = enforceRange(args[2]);
      const order = args.map((_, index) => index);
      if (method === "importKey") order.splice(1, 2, 2, 1);
      else if (method === "unwrapKey") order.splice(1, 4, 3, 4, 1, 2);
      for (const index of order) encoded[index] = encode(args[index], into);
      const request = JSON.stringify({
        method,
        args: encoded,
        keys: into.keys,
      });
      return new Promise<never>((resolve, reject) => {
        native.subtle(
          request,
          into.buffers,
          into.materials,
          (error, result, outputs) => {
            if (error == null)
              resolve(decode(JSON.parse(result ?? "null"), outputs) as never);
            else reject(failure(error));
          },
        );
      });
    };

  const subtle: SubtleCrypto = platformObject({
    encrypt: forward("encrypt"),
    decrypt: forward("decrypt"),
    sign: forward("sign"),
    verify: forward("verify"),
    digest: forward("digest"),
    generateKey: forward("generateKey"),
    deriveKey: forward("deriveKey"),
    deriveBits: forward("deriveBits"),
    importKey: forward("importKey"),
    exportKey: forward("exportKey"),
    wrapKey: forward("wrapKey"),
    unwrapKey: forward("unwrapKey"),
  });

  return platformObject({ getRandomValues, randomUUID, subtle });
}
