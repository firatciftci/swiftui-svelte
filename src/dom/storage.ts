class ForgetfulStorage implements Storage {
  readonly length = 0;

  clear(): void {}

  getItem(): null {
    return null;
  }

  key(): null {
    return null;
  }

  removeItem(): void {}

  setItem(): void {}
}

if (import.meta.env.SSR)
  for (const name of ["localStorage", "sessionStorage"])
    Object.defineProperty(globalThis, name, {
      value: new ForgetfulStorage(),
      configurable: true,
    });
