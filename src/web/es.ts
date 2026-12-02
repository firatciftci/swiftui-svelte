if (!Reflect.has(ArrayBuffer.prototype, "transfer")) {
  // eslint-disable-next-line no-extend-native
  Object.defineProperty(ArrayBuffer.prototype, "transfer", {
    value: function transfer(this: ArrayBuffer, length?: number): ArrayBuffer {
      const copy = new ArrayBuffer(length ?? this.byteLength);
      new Uint8Array(copy).set(
        new Uint8Array(this, 0, Math.min(this.byteLength, copy.byteLength)),
      );
      return copy;
    },
    writable: true,
    configurable: true,
  });
}

if (!Reflect.has(Array.prototype, "toSorted")) {
  // eslint-disable-next-line no-extend-native
  Object.defineProperty(Array.prototype, "toSorted", {
    value: function toSorted<T>(
      this: Array<T>,
      compare?: (a: T, b: T) => number,
    ): Array<T> {
      const copy = [...this];
      copy.sort(compare);
      return copy;
    },
    writable: true,
    configurable: true,
  });
}
