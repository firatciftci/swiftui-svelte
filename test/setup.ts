import { domainToASCII } from "node:url";
import { useNativeEncoding } from "@sveltenative/swiftui/web/encoding";
import { createStorage } from "@sveltenative/swiftui/web/storage";
import { useNativeDomainToASCII } from "@sveltenative/swiftui/web/url";
import { installBridge } from "./bridge.ts";

installBridge();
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

useNativeDomainToASCII((domain) => domainToASCII(domain));
