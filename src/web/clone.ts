import { BlobShim, FileShim } from "./blob.ts";
import { cloneKey, CryptoKeyShim } from "./crypto.ts";
import { isHermes } from "./es.ts";
import { DOMExceptionShim } from "./events.ts";
import { isPlatformObject } from "./platform.ts";

const errorTypes = new Map<string, ErrorConstructor>([
  ["Error", Error],
  ["EvalError", EvalError],
  ["RangeError", RangeError],
  ["ReferenceError", ReferenceError],
  ["SyntaxError", SyntaxError],
  ["TypeError", TypeError],
  ["URIError", URIError],
]);

type TypedArrayConstructor = new (
  buffer: ArrayBuffer,
  byteOffset: number,
  length?: number,
) => ArrayBufferView;

function copyBuffer(buffer: ArrayBuffer): ArrayBuffer {
  if (!buffer.resizable) return buffer.slice(0);
  const copy = new ArrayBuffer(buffer.byteLength, {
    maxByteLength: buffer.maxByteLength,
  });
  new Uint8Array(copy).set(new Uint8Array(buffer));
  return copy;
}

function isOutOfBounds(view: ArrayBufferView): boolean {
  try {
    if (view instanceof DataView) void view.byteLength;
    else void (view as Uint8Array).slice(0, 0);
    return false;
  } catch {
    return true;
  }
}

function isLengthTracking(view: ArrayBufferView, buffer: ArrayBuffer): boolean {
  if (!buffer.resizable) return false;
  const { byteLength } = buffer;
  const before = view.byteLength;
  if (byteLength + 8 > buffer.maxByteLength)
    return byteLength - view.byteOffset - before < 8;
  buffer.resize(byteLength + 8);
  const isTracking = view.byteLength !== before;
  buffer.resize(byteLength);
  return isTracking;
}

function described(value: unknown): string {
  if (typeof value !== "object" || value == null) return String(value);
  const type: unknown = Reflect.get(value, "constructor");
  const name = typeof type === "function" ? type.name : "";
  return name === "" || name === "Object" ? "An object" : `${name} object`;
}

function uncloneable(value: unknown): never {
  throw new DOMExceptionShim(
    `${described(value)} could not be cloned.`,
    "DataCloneError",
  );
}

export function structuredCloneShim<T>(
  value: T,
  options: StructuredSerializeOptions = {},
): T {
  const memory = new Map<unknown, unknown>();
  const transfer = options.transfer ?? [];
  for (const item of transfer) {
    if (!(item instanceof ArrayBuffer)) uncloneable(item);
    if (memory.has(item))
      throw new DOMExceptionShim(
        "An ArrayBuffer was transferred twice.",
        "DataCloneError",
      );
    if (item.detached)
      throw new DOMExceptionShim(
        "An ArrayBuffer is detached and could not be cloned.",
        "DataCloneError",
      );
    memory.set(item, copyBuffer(item));
  }

  const clone = (input: unknown): unknown => {
    if (typeof input === "symbol" || typeof input === "function")
      uncloneable(input);
    if (input === null || typeof input !== "object") return input;
    if (memory.has(input)) return memory.get(input);
    const remember = <V>(output: V): V => {
      memory.set(input, output);
      return output;
    };
    if (input instanceof Boolean) return remember(new Object(input.valueOf()));
    if (input instanceof Number) return remember(new Object(input.valueOf()));
    if (input instanceof String) return remember(new Object(input.valueOf()));
    if (typeof BigInt === "function" && input instanceof BigInt)
      return remember(new Object(input.valueOf()));
    if (input instanceof Date) return remember(new Date(input));
    if (input instanceof RegExp)
      return remember(new RegExp(input.source, input.flags));
    if (input instanceof ArrayBuffer) {
      if (input.detached) uncloneable(input);
      return remember(copyBuffer(input));
    }
    if (ArrayBuffer.isView(input)) {
      if (isOutOfBounds(input)) uncloneable(input);
      const isTracking = isLengthTracking(input, input.buffer as ArrayBuffer);
      const buffer = clone(input.buffer) as ArrayBuffer;
      if (input instanceof DataView)
        return remember(
          new DataView(
            buffer,
            input.byteOffset,
            isTracking ? undefined : input.byteLength,
          ),
        );
      const TypedArray = input.constructor as TypedArrayConstructor;
      return remember(
        new TypedArray(
          buffer,
          input.byteOffset,
          isTracking ? undefined : Number(Reflect.get(input, "length")),
        ),
      );
    }
    if (input instanceof Map) {
      const output = remember(new Map());
      for (const [key, entry] of input) output.set(clone(key), clone(entry));
      return output;
    }
    if (input instanceof Set) {
      const output = remember(new Set());
      for (const entry of input) output.add(clone(entry));
      return output;
    }
    if (input instanceof FileShim) {
      return remember(
        new FileShim([input], input.name, {
          type: input.type,
          lastModified: input.lastModified,
        }),
      );
    }
    if (input instanceof BlobShim)
      return remember(new BlobShim([input], { type: input.type }));
    if (input instanceof CryptoKeyShim) return remember(cloneKey(input));
    if (input instanceof DOMExceptionShim)
      return remember(new DOMExceptionShim(input.message, input.name));
    if (input instanceof Error) {
      const ErrorType = errorTypes.get(input.name) ?? Error;
      const output = remember(
        Object.hasOwn(input, "message")
          ? new ErrorType(input.message)
          : new ErrorType(),
      );
      if (input.stack != null)
        Object.defineProperty(output, "stack", {
          value: input.stack,
          writable: true,
          configurable: true,
        });
      if (Object.hasOwn(input, "cause")) {
        Object.defineProperty(output, "cause", {
          value: clone(input.cause),
          writable: true,
          configurable: true,
        });
      }
      return output;
    }
    if (
      isPlatformObject(input) ||
      input instanceof Promise ||
      input instanceof WeakMap ||
      input instanceof WeakSet ||
      (typeof WeakRef === "function" && input instanceof WeakRef)
    ) {
      uncloneable(input);
    }
    if (Array.isArray(input)) {
      const output = remember<Array<unknown>>([]);
      output.length = input.length;
      for (const key of Object.keys(input))
        Reflect.set(output, key, clone(Reflect.get(input, key)));
      return output;
    }
    const output = remember<Record<string, unknown>>({});
    for (const key of Object.keys(input))
      output[key] = clone(Reflect.get(input, key));
    return output;
  };

  const result = clone(value) as T;
  for (const item of transfer)
    if (
      item instanceof ArrayBuffer &&
      (!isHermes || typeof item.transfer === "function")
    )
      item.transfer();
  return result;
}
