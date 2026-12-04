import { useNativeEncoding } from "@sveltenative/core/web/encoding";
import { createStorage } from "@sveltenative/core/web/storage";
import { installBridge } from "./bridge.ts";

installBridge();
Object.assign(globalThis, {
  __sveltenativeIcons: new Proxy<Record<string, { name: string }>>(
    {},
    {
      get: (_, key) =>
        typeof key === "string" ? { name: key.replace(/^sf:/, "") } : undefined,
      getOwnPropertyDescriptor: (_, key) =>
        typeof key === "string"
          ? {
              value: { name: key.replace(/^sf:/, "") },
              configurable: true,
              enumerable: true,
              writable: true,
            }
          : undefined,
    },
  ),
});
Object.assign(globalThis, { localStorage: createStorage([]) });

function orNull<Result>(run: () => Result): Result | null {
  try {
    return run();
  } catch {
    return null;
  }
}

useNativeEncoding({
  open: (label, isFatal) => {
    if (!/^[\d_a-z.:-]+$/.test(label)) return null;
    const decoder = orNull(
      () => new TextDecoder(label, { fatal: isFatal, ignoreBOM: true }),
    );
    if (decoder == null) return null;
    return {
      encoding: decoder.encoding,
      decode: (bytes, isStream) =>
        orNull(() => decoder.decode(bytes, { stream: isStream })),
    };
  },
  encodeUTF8: (text) => new TextEncoder().encode(text),
  atob: (data) => orNull(() => atob(data)),
  btoa: (data) => orNull(() => btoa(data)),
});
