const loneSurrogate = /[\uD800-\uDFFF]/u;

export function withResolvers<T>(): PromiseWithResolvers<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

export function hasOwn(object: object, key: PropertyKey): boolean {
  return Object.getOwnPropertyDescriptor(object, key) != null;
}

export function isDetached(buffer: ArrayBufferLike): boolean {
  return Reflect.get(buffer, "detached") === true;
}

export function detach(buffer: ArrayBuffer): void {
  const transfer: unknown = Reflect.get(buffer, "transfer");
  if (typeof transfer === "function") Reflect.apply(transfer, buffer, []);
}

export function isWellFormed(text: string): boolean {
  return !loneSurrogate.test(text);
}

export function toWellFormed(text: string): string {
  return text.replaceAll(new RegExp(loneSurrogate, "gu"), "�");
}

export function sorted<T>(
  items: Iterable<T>,
  compare?: (left: T, right: T) => number,
): Array<T> {
  return [...items].sort(compare);
}

export function reversed<T>(items: Iterable<T>): Array<T> {
  return [...items].reverse();
}
