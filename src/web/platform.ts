const platformObjects = new WeakSet<object>();

export function platformObject<T extends object>(value: T): T {
  platformObjects.add(value);
  return value;
}

export function isPlatformObject(value: object): boolean {
  let current: object | null = value;
  while (current != null) {
    if (platformObjects.has(current)) return true;
    current = Reflect.getPrototypeOf(current);
  }
  return false;
}
