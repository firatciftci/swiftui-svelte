declare const __SVELTENATIVE_HERMES__: boolean | undefined;

export const isHermes =
  typeof __SVELTENATIVE_HERMES__ !== "undefined" && __SVELTENATIVE_HERMES__;

if (isHermes && !Reflect.has(Array.prototype, "toSorted")) {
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
