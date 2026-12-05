import {
  collect,
  deep,
  delay,
  equal,
  hex,
  ok,
  rejects,
  throws,
} from "./assert.ts";
import encodingData from "./encodings.json" with { type: "json" };
import { fileReaderCases } from "./filereader.ts";
import { indexedDBCases } from "./indexeddb.ts";
import { navigatorCases } from "./navigator.ts";
import { subtleCases } from "./subtle.ts";
import setterData from "./wpt/url/resources/setters_tests.json" with { type: "json" };
import urlData from "./wpt/url/resources/urltestdata.json" with { type: "json" };

export type Web = {
  DOMException: typeof DOMException;
  Event: typeof Event;
  EventTarget: typeof EventTarget;
  CustomEvent: typeof CustomEvent;
  AbortController: typeof AbortController;
  AbortSignal: typeof AbortSignal;
  TextEncoder: typeof TextEncoder;
  TextDecoder: typeof TextDecoder;
  atob: typeof atob;
  btoa: typeof btoa;
  URL: typeof URL;
  URLSearchParams: typeof URLSearchParams;
  structuredClone: typeof structuredClone;
  ReadableStream: typeof ReadableStream;
  WritableStream: typeof WritableStream;
  TransformStream: typeof TransformStream;
  TextEncoderStream: typeof TextEncoderStream;
  TextDecoderStream: typeof TextDecoderStream;
  CountQueuingStrategy: typeof CountQueuingStrategy;
  ByteLengthQueuingStrategy: typeof ByteLengthQueuingStrategy;
  Blob: typeof Blob;
  File: typeof File;
  FormData: typeof FormData;
  Headers: typeof Headers;
  Request: typeof Request;
  Response: typeof Response;
  fetch: typeof fetch;
  WebSocket: typeof WebSocket;
  EventSource?: typeof EventSource;
  crypto: Pick<Crypto, "getRandomValues" | "randomUUID" | "subtle">;
  performance: Pick<
    Performance,
    | "now"
    | "timeOrigin"
    | "mark"
    | "measure"
    | "getEntriesByName"
    | "getEntriesByType"
    | "clearMarks"
    | "clearMeasures"
  >;
  PerformanceEntry: typeof PerformanceEntry;
  PerformanceMark: typeof PerformanceMark;
  PerformanceMeasure: typeof PerformanceMeasure;
  PerformanceObserver: typeof PerformanceObserver;
  navigator: Pick<Navigator, "language" | "languages"> &
    Partial<Pick<Navigator, "clipboard" | "share" | "canShare">>;
  FileReader?: typeof FileReader;
  ProgressEvent?: typeof ProgressEvent;
  indexedDB?: IDBFactory;
  IDBKeyRange?: typeof IDBKeyRange;
  host?: {
    sessionStorage: Storage;
    matchMedia: (query: string) => MediaQueryList;
    onLine: () => boolean;
    addEventListener: (type: string, listener: (event: Event) => void) => void;
    removeEventListener: (
      type: string,
      listener: (event: Event) => void,
    ) => void;
    setEnvironment: (changes: Record<string, unknown>) => void;
    globals: { window: unknown; self: unknown; global: unknown };
    file: (text: string, name: string, type: string) => File;
  };
};

export type Server = { http: string; ws: string };

export type Case = { name: string; run: (web: Web, server: Server) => unknown };

type Host = NonNullable<Web["host"]>;

function eventSource(web: Web): typeof EventSource {
  if (web.EventSource == null)
    throw new Error("This case needs the host's EventSource");
  return web.EventSource;
}

function host(web: Web): Host {
  if (web.host == null) throw new Error("This case needs the host environment");
  return web.host;
}

export const cases: Array<Case> = [];
export const hostCases = new Set<string>();

function test(name: string, run: Case["run"]): void {
  cases.push({ name, run });
}

function hostTest(name: string, run: Case["run"]): void {
  hostCases.add(name);
  cases.push({ name, run });
}

test("events dispatch to listeners in order, once, and deduplicated", (web) => {
  const target = new web.EventTarget();
  const calls: Array<string> = [];
  const first = (): void => void calls.push("first");
  target.addEventListener("ping", first);
  target.addEventListener("ping", first);
  target.addEventListener(
    "ping",
    () => {
      calls.push("once");
    },
    { once: true },
  );
  target.addEventListener("ping", {
    handleEvent: () => {
      calls.push("object");
    },
  });
  equal(target.dispatchEvent(new web.Event("ping")), true);
  target.dispatchEvent(new web.Event("ping"));
  deep(calls, ["first", "once", "object", "first", "object"]);
  target.removeEventListener("ping", first);
  target.dispatchEvent(new web.Event("ping"));
  deep(calls, ["first", "once", "object", "first", "object", "object"]);
});

test("events support preventDefault, stopImmediatePropagation, and signals", (web) => {
  const target = new web.EventTarget();
  const controller = new web.AbortController();
  let seen = 0;
  target.addEventListener("go", (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  });
  target.addEventListener("go", () => seen++);
  target.addEventListener("other", () => seen++, { signal: controller.signal });
  const cancelable = new web.Event("go", { cancelable: true });
  equal(target.dispatchEvent(cancelable), false);
  equal(cancelable.defaultPrevented, true);
  equal(target.dispatchEvent(new web.Event("go")), true);
  equal(seen, 0);
  target.dispatchEvent(new web.Event("other"));
  controller.abort();
  target.dispatchEvent(new web.Event("other"));
  equal(seen, 1);
});

test("events expose their target, type, and flags", (web) => {
  const target = new web.EventTarget();
  let current: unknown = null;
  const event = new web.Event("look", { bubbles: true, cancelable: true });
  target.addEventListener("look", (received) => {
    current = received.currentTarget;
    equal(received.eventPhase, 2);
  });
  target.dispatchEvent(event);
  equal(current, target);
  equal(event.target, target);
  equal(event.currentTarget, null);
  equal(event.type, "look");
  equal(event.bubbles, true);
  equal(event.cancelable, true);
  equal(event.isTrusted, false);
});

function trustedGetter(event: Event): unknown {
  return Reflect.get(
    Object.getOwnPropertyDescriptor(event, "isTrusted") ?? {},
    "get",
  );
}

hostTest("events read options and isTrusted the way WebIDL defines", (web) => {
  const target = new web.EventTarget();
  const event = new web.Event("look");
  equal(typeof trustedGetter(event), "function");
  equal(trustedGetter(event), trustedGetter(new web.Event("other")));
  const read = new Array<string>();
  const options = {
    get capture() {
      read.push("capture");
      return false;
    },
    get once() {
      read.push("once");
      return false;
    },
    get passive() {
      read.push("passive");
      return false;
    },
  };
  target.addEventListener("look", null, options);
  deep(read, ["capture", "once", "passive"]);
});

test("CustomEvent carries detail", (web) => {
  const target = new web.EventTarget();
  let detail: unknown;
  target.addEventListener(
    "custom",
    (event) => (detail = (event as CustomEvent<{ id: number }>).detail),
  );
  target.dispatchEvent(new web.CustomEvent("custom", { detail: { id: 7 } }));
  deep(detail, { id: 7 });
  equal(new web.CustomEvent("empty").detail, null);
});

test("DOMException has a name, message, and legacy code", (web) => {
  const error = new web.DOMException("Gone", "AbortError");
  equal(error.name, "AbortError");
  equal(error.message, "Gone");
  equal(Reflect.get(error, "code"), 20);
  equal(Reflect.get(new web.DOMException("x", "CustomError"), "code"), 0);
  ok(error instanceof Error, "DOMException is an Error");
});

test("AbortController aborts once with an AbortError by default", (web) => {
  const controller = new web.AbortController();
  let events = 0;
  controller.signal.addEventListener("abort", () => events++);
  equal(controller.signal.aborted, false);
  controller.abort();
  controller.abort("again");
  equal(events, 1);
  equal(controller.signal.aborted, true);
  equal((controller.signal.reason as Error).name, "AbortError");
  throws(() => controller.signal.throwIfAborted(), "AbortError");
});

test("AbortSignal.abort, timeout, and any", async (web) => {
  equal(web.AbortSignal.abort("why").reason, "why");
  const timeout = web.AbortSignal.timeout(10);
  equal(timeout.aborted, false);
  await delay(40);
  equal(timeout.aborted, true);
  equal((timeout.reason as Error).name, "TimeoutError");
  const controller = new web.AbortController();
  const combined = web.AbortSignal.any([
    controller.signal,
    web.AbortSignal.timeout(10_000),
  ]);
  controller.abort("first");
  equal(combined.aborted, true);
  equal(combined.reason, "first");
  equal(web.AbortSignal.any([web.AbortSignal.abort("done")]).reason, "done");
});

function countListeners(signal: AbortSignal): () => number {
  let count = 0;
  const add = signal.addEventListener.bind(signal);
  const remove = signal.removeEventListener.bind(signal);
  signal.addEventListener = ((
    ...args: Parameters<AbortSignal["addEventListener"]>
  ): void => {
    count += 1;
    add(...args);
  }) as AbortSignal["addEventListener"];
  signal.removeEventListener = ((
    ...args: Parameters<AbortSignal["removeEventListener"]>
  ): void => {
    count -= 1;
    remove(...args);
  }) as AbortSignal["removeEventListener"];
  return () => count;
}

hostTest("AbortSignal.any follows its sources without listening", (web) => {
  const first = new web.AbortController();
  const second = new web.AbortController();
  const listeners = countListeners(second.signal);
  const combined = web.AbortSignal.any([first.signal, second.signal]);
  const nested = web.AbortSignal.any([combined]);
  equal(listeners(), 0);
  first.abort("first");
  equal(nested.reason, "first");
  equal(combined.reason, "first");
  equal(listeners(), 0);
  second.abort("second");
  equal(combined.reason, "first");
});

hostTest(
  "requests and fetches don't leave abort listeners behind",
  async (web, server) => {
    const controller = new web.AbortController();
    const listeners = countListeners(controller.signal);
    for (let index = 0; index < 1000; index += 1)
      void new web.Request(`${server.http}/json`, {
        signal: controller.signal,
      });
    equal(listeners(), 0);
    for (let index = 0; index < 20; index += 1) {
      const response = await web.fetch(`${server.http}/json`, {
        signal: controller.signal,
      });
      await response.text();
    }
    const canceled = await web.fetch(`${server.http}/json`, {
      signal: controller.signal,
    });
    await canceled.body?.cancel();
    equal(listeners(), 0);
    const pending = web.fetch(`${server.http}/json`, {
      signal: controller.signal,
    });
    controller.abort("stop");
    let reason: unknown = null;
    try {
      await pending;
    } catch (error) {
      reason = error;
    }
    equal(reason, "stop");
  },
);

test("TextEncoder encodes UTF-8, including astral and lone surrogates", (web) => {
  const encoder = new web.TextEncoder();
  equal(encoder.encoding, "utf-8");
  equal(hex(encoder.encode("aé€😀")), "61c3a9e282acf09f9880");
  equal(hex(encoder.encode("\u{D800}x")), "efbfbd78");
  equal(
    hex(encoder.encode("\u{DC00}a\u{D83D}\u{D83D}\u{DE00}\u{D83D}")),
    "efbfbd61efbfbdf09f9880efbfbd",
  );
  equal(new web.TextEncoder().encode("a\u{0}b").length, 3);
  equal(encoder.encode().length, 0);
  const target = new Uint8Array(5);
  deep(encoder.encodeInto("a😀b", target), { read: 3, written: 5 });
  deep(encoder.encodeInto("😀😀", new Uint8Array(6)), { read: 2, written: 4 });
});

test("TextDecoder decodes UTF-8, handles errors, the BOM, and streaming", (web) => {
  const decoder = new web.TextDecoder();
  const bytes = new web.TextEncoder().encode("Merhaba dünya 🌍");
  equal(decoder.decode(bytes), "Merhaba dünya 🌍");
  equal(decoder.decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x41])), "A");
  equal(
    new web.TextDecoder("utf-8", { ignoreBOM: true }).decode(
      new Uint8Array([0xef, 0xbb, 0xbf, 0x41]),
    ),
    "\u{FEFF}A",
  );
  const twice = new Uint8Array([0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf, 0x41]);
  equal(decoder.decode(twice), "\u{FEFF}A");
  equal(
    new web.TextDecoder("utf-8", { ignoreBOM: true }).decode(twice),
    "\u{FEFF}\u{FEFF}A",
  );
  equal(
    decoder.decode(new Uint8Array([0x41, 0xff, 0x42, 0xe2, 0x82])),
    "A\u{FFFD}B\u{FFFD}",
  );
  equal(decoder.decode(new Uint8Array([0xf0, 0x9f, 0x98])), "\u{FFFD}");
  throws(
    () =>
      new web.TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array([0xc3]),
      ),
    "TypeError",
  );
  const stream = new web.TextDecoder();
  equal(
    stream.decode(new Uint8Array([0xf0, 0x9f]), { stream: true }) +
      stream.decode(new Uint8Array([0x98, 0x80])),
    "😀",
  );
  equal(decoder.decode(bytes.buffer), "Merhaba dünya 🌍");
  equal(decoder.decode(new DataView(bytes.buffer, 0, 7)), "Merhaba");
  equal(decoder.decode(), "");
});

test("TextDecoder replaces each maximal invalid UTF-8 subpart once", (web) => {
  const decode = (bytes: Array<number>): string =>
    new web.TextDecoder().decode(new Uint8Array(bytes));
  equal(decode([0xc0, 0x80, 0x41]), "\u{FFFD}\u{FFFD}A");
  equal(decode([0xe0, 0x80, 0x80]), "\u{FFFD}\u{FFFD}\u{FFFD}");
  equal(decode([0xed, 0xa0, 0x80]), "\u{FFFD}\u{FFFD}\u{FFFD}");
  equal(decode([0xf4, 0x90, 0x80, 0x80]), "\u{FFFD}".repeat(4));
  equal(decode([0xf5, 0xff, 0x41]), "\u{FFFD}\u{FFFD}A");
  equal(decode([0xe2, 0x82, 0x41, 0xf0, 0x9f, 0x98]), "\u{FFFD}A\u{FFFD}");
  equal(decode([0x61, 0x00, 0x62]), "a\u{0}b");
  const stream = new web.TextDecoder();
  deep(
    [
      stream.decode(new Uint8Array([0xf0]), { stream: true }),
      stream.decode(new Uint8Array([0x9f, 0x98]), { stream: true }),
      stream.decode(new Uint8Array([0x80, 0xe2, 0x41]), { stream: true }),
      stream.decode(new Uint8Array([0xc3]), { stream: true }),
      stream.decode(),
    ],
    ["", "", "😀\u{FFFD}A", "", "\u{FFFD}"],
  );
  const strict = new web.TextDecoder("utf-8", { fatal: true });
  equal(strict.decode(new Uint8Array([0xc3]), { stream: true }), "");
  equal(strict.decode(new Uint8Array([0xa9])), "é");
  throws(() => strict.decode(new Uint8Array([0xed, 0xa0, 0x80])), "TypeError");
  equal(strict.decode(new Uint8Array([0x41])), "A");
});

test("TextDecoder supports UTF-16LE and Latin-1 labels", (web) => {
  equal(
    new web.TextDecoder("utf-16le").decode(
      new Uint8Array([0x48, 0x00, 0x3d, 0xd8, 0x00, 0xde]),
    ),
    "H😀",
  );
  const latin = new web.TextDecoder("latin1");
  equal(latin.encoding, "windows-1252");
  equal(latin.decode(new Uint8Array([0x63, 0x61, 0x66, 0xe9, 0x80])), "café€");
  equal(new web.TextDecoder("\t\n\f\r UTF8 ").encoding, "utf-8");
  throws(() => new web.TextDecoder("klingon"), "RangeError");
  for (const label of ["\vutf-8", "utf-8\u2028", "\u00A0utf-8"])
    throws(() => new web.TextDecoder(label), "RangeError");
});

hostTest("TextDecoder lowercases labels as ASCII only", (web) => {
  throws(() => new web.TextDecoder("\u212Aoi8-r"), "RangeError");
});

test("TextDecoder recognizes every WHATWG encoding label", (web) => {
  for (const { encodings } of encodingData) {
    for (const { name, labels } of encodings) {
      for (const label of labels) {
        if (name === "replacement") {
          throws(() => new web.TextDecoder(label), "RangeError");
          continue;
        }
        equal(new web.TextDecoder(label).encoding, name.toLowerCase());
        equal(
          new web.TextDecoder(`\t ${label.toUpperCase()}\n`).encoding,
          name.toLowerCase(),
        );
      }
    }
  }
});

test("TextDecoder decodes legacy encodings", (web) => {
  const decode = (label: string, bytes: Array<number>): string =>
    new web.TextDecoder(label).decode(new Uint8Array(bytes));
  const turkish = [
    0xde, 0x69, 0xfe, 0x6c, 0x69, 0x27, 0x64, 0x65, 0x20, 0xe7, 0x61, 0xf0,
    0x72, 0xfd, 0x3a, 0x20, 0xdd, 0xf0, 0x6e, 0x65, 0x2c, 0x20, 0xfd, 0x68,
    0x6c, 0x61, 0x6d, 0x75, 0x72, 0x2c, 0x20, 0xf6, 0xf0, 0xfc, 0x6e,
  ];
  for (const label of ["windows-1254", "iso-8859-9", "latin5"]) {
    equal(decode(label, turkish), "Şişli'de çağrı: İğne, ıhlamur, öğün");
  }
  equal(decode("iso-8859-9", [0x80, 0x81]), "€\u{81}");
  equal(decode("windows-1253", [0x41, 0xaa, 0xe1]), "A\u{FFFD}α");
  equal(
    decode("koi8-u", [0xf5, 0xcb, 0xd2, 0xc1, 0xa7, 0xce, 0xc1]),
    "Україна",
  );
  equal(decode("ibm866", [0x8f, 0xe0, 0xa8, 0xa2, 0xa5, 0xe2]), "Привет");
  equal(decode("x-mac-cyrillic", [0x80, 0xff]), "А€");
  equal(decode("x-user-defined", [0x41, 0x80, 0xff]), "A\u{F780}\u{F7FF}");
  equal(
    decode("shift_jis", [0x93, 0xfa, 0x96, 0x7b, 0x8c, 0xea, 0xb6, 0xc5]),
    "日本語ｶﾅ",
  );
  equal(
    decode(
      "euc-jp",
      [
        0xc6, 0xfc, 0xcb, 0xdc, 0xb8, 0xec, 0x8e, 0xb6, 0x8e, 0xc5, 0x8f, 0xb0,
        0xa1,
      ],
    ),
    "日本語ｶﾅ丂",
  );
  equal(
    decode(
      "iso-2022-jp",
      [0x1b, 0x24, 0x42, 0x46, 0x7c, 0x4b, 0x5c, 0x1b, 0x28, 0x42, 0x61],
    ),
    "日本a",
  );
  equal(decode("gbk", [0xd6, 0xd0, 0xce, 0xc4, 0x80, 0xff]), "中文€\u{FFFD}");
  equal(
    decode("gb18030", [0x94, 0x39, 0xfc, 0x36, 0x81, 0x30, 0x84, 0x36]),
    "😀¥",
  );
  equal(decode("big5", [0xa4, 0xa4, 0xa4, 0xe5, 0xa1, 0x45]), "中文‧");
  equal(decode("euc-kr", [0xc7, 0xd1, 0xb1, 0xb9, 0xbe, 0xee]), "한국어");
  equal(
    decode("utf-16be", [0xfe, 0xff, 0x00, 0x48, 0xd8, 0x3d, 0xde, 0x00]),
    "H😀",
  );
  equal(
    new web.TextDecoder("utf-16be", { ignoreBOM: true }).decode(
      new Uint8Array([0xfe, 0xff, 0x00, 0x48]),
    ),
    "\u{FEFF}H",
  );
  equal(decode("shift_jis", [0x81, 0x39]), "\u{FFFD}9");
  equal(decode("iso-2022-jp", [0x1b, 0x24, 0x42, 0x46]), "\u{FFFD}");
});

test("TextDecoder streams legacy encodings and throws when fatal", (web) => {
  const japanese = new web.TextDecoder("shift_jis");
  deep(
    [
      japanese.decode(new Uint8Array([0x93]), { stream: true }),
      japanese.decode(new Uint8Array([0xfa, 0x96]), { stream: true }),
      japanese.decode(new Uint8Array([0x7b])),
    ],
    ["", "日", "本"],
  );
  equal(japanese.decode(new Uint8Array([0x93])), "\u{FFFD}");
  equal(japanese.decode(new Uint8Array([0x41])), "A");
  const chinese = new web.TextDecoder("gb18030");
  deep(
    [
      chinese.decode(new Uint8Array([0x94, 0x39]), { stream: true }),
      chinese.decode(new Uint8Array([0xfc]), { stream: true }),
      chinese.decode(new Uint8Array([0x36])),
    ],
    ["", "", "😀"],
  );
  const shifts = new web.TextDecoder("iso-2022-jp");
  equal(
    shifts.decode(new Uint8Array([0x1b, 0x24]), { stream: true }) +
      shifts.decode(new Uint8Array([0x42, 0x46, 0x7c]), { stream: true }) +
      shifts.decode(new Uint8Array([0x1b, 0x28, 0x42, 0x61])),
    "日a",
  );
  for (const [label, bytes] of [
    ["shift_jis", [0x81]],
    ["windows-1253", [0xaa]],
    ["euc-kr", [0xc7, 0x20]],
    ["utf-16be", [0xd8, 0x3d]],
  ] as const) {
    throws(
      () =>
        new web.TextDecoder(label, { fatal: true }).decode(
          new Uint8Array(bytes),
        ),
      "TypeError",
    );
  }
  const strict = new web.TextDecoder("big5", { fatal: true });
  throws(() => strict.decode(new Uint8Array([0xa4])), "TypeError");
  equal(strict.decode(new Uint8Array([0xa4, 0xa4])), "中");
});

test("atob and btoa round trip and reject bad input", (web) => {
  equal(web.btoa("Hello, world"), "SGVsbG8sIHdvcmxk");
  equal(web.btoa("\u{FF}\u{FE}"), "//4=");
  equal(web.atob("SGVsbG8sIHdvcmxk"), "Hello, world");
  equal(web.atob(" SGVs bG8 "), "Hello");
  equal(web.atob("YQ"), "a");
  throws(() => web.btoa("€"), "InvalidCharacterError");
  throws(() => web.atob("a"), "InvalidCharacterError");
  throws(() => web.atob("a*b="), "InvalidCharacterError");
  equal(web.atob("YQ=="), "a");
  equal(web.atob("YR"), "a");
  equal(web.atob("\tY Q\n=\f=\r"), "a");
  equal(web.atob(""), "");
  throws(() => web.atob("YQ="), "InvalidCharacterError");
  throws(() => web.atob("YQ==="), "InvalidCharacterError");
  throws(() => web.atob("Y\u{100}"), "InvalidCharacterError");
  throws(() => web.btoa("a\u{100}"), "InvalidCharacterError");
  let every = "";
  for (let code = 0; code < 256; code++) every += String.fromCharCode(code);
  equal(web.atob(web.btoa(every)), every);
  equal(web.btoa(every).slice(-8), "/P3+/w==");
});

type URLCase = {
  input: string;
  base: string | null;
  failure?: boolean;
  href?: string;
  origin?: string;
};

test("URL passes the web-platform-tests parsing data", (web) => {
  const failures: Array<string> = [];
  for (const entry of urlData as Array<unknown>) {
    if (typeof entry !== "object" || entry === null) continue;
    const { input, base, failure, href, origin } = entry as URLCase;
    let url: URL | null = null;
    try {
      url = new web.URL(input, base ?? undefined);
    } catch {
      url = null;
    }
    const isMatches =
      failure === true
        ? url == null
        : url != null &&
          url.href === href &&
          (origin == null || url.origin === origin);
    if (!isMatches) {
      failures.push(
        `${JSON.stringify(input)} against ${String(base)}: ${String(url?.href)}`,
      );
    }
  }
  deep(failures.slice(0, 5), []);
});

test("URL setters pass the web-platform-tests data", (web) => {
  const failures: Array<string> = [];
  for (const [property, tests] of Object.entries(setterData)) {
    if (!Array.isArray(tests)) continue;
    for (const test of tests as Array<unknown>) {
      if (typeof test !== "object" || test === null) continue;
      const {
        href,
        new_value: value,
        expected,
      } = test as {
        href: string;
        new_value: string;
        expected: Record<string, string>;
      };
      const url = new web.URL(href);
      Reflect.set(url, property, value);
      for (const [key, result] of Object.entries(expected)) {
        if (Reflect.get(url, key) !== result)
          failures.push(
            `${property}=${JSON.stringify(value)} on ${href}: ${key}`,
          );
      }
    }
  }
  deep(failures.slice(0, 5), []);
});

test("URL exposes components, canParse, parse, and JSON", (web) => {
  const url = new web.URL(
    "../b/c?x=1#top",
    "https://user:pw@例子.example:8080/a/z",
  );
  equal(url.href, "https://user:pw@xn--fsqu00a.example:8080/b/c?x=1#top");
  equal(url.origin, "https://xn--fsqu00a.example:8080");
  equal(url.host, "xn--fsqu00a.example:8080");
  equal(url.pathname, "/b/c");
  equal(
    JSON.stringify({ url }),
    '{"url":"https://user:pw@xn--fsqu00a.example:8080/b/c?x=1#top"}',
  );
  equal(web.URL.canParse("nope"), false);
  equal(web.URL.canParse("/x", "http://a"), true);
  throws(() => new web.URL("http://exa mple.com"), "TypeError");
  url.port = "443";
  equal(url.port, "");
  url.protocol = "http";
  url.port = "81";
  equal(url.href, "http://user:pw@xn--fsqu00a.example:81/b/c?x=1#top");
  url.searchParams.append("y", "a b");
  equal(url.search, "?x=1&y=a+b");
  url.search = "";
  equal(url.searchParams.size, 0);
});

test("URLSearchParams parses, mutates, sorts, and serializes", (web) => {
  const params = new web.URLSearchParams("?a=1&b=x+y&a=2&c=%F0%9F%98%80&d");
  equal(params.get("a"), "1");
  deep(params.getAll("a"), ["1", "2"]);
  equal(params.get("b"), "x y");
  equal(params.get("c"), "😀");
  equal(params.get("d"), "");
  equal(params.get("missing"), null);
  equal(params.has("a", "2"), true);
  equal(params.size, 5);
  params.set("a", "3");
  params.delete("d");
  params.append("z", "~!'()*");
  params.sort();
  equal(params.toString(), "a=3&b=x+y&c=%F0%9F%98%80&z=%7E%21%27%28%29*");
  deep(collect(params.keys()), ["a", "b", "c", "z"]);
  deep(Object.fromEntries(new web.URLSearchParams({ q: "1", r: "2" })), {
    q: "1",
    r: "2",
  });
  deep([...new web.URLSearchParams([["k", "v"]])], [["k", "v"]]);
  const order: Array<string> = [];
  new web.URLSearchParams("b=2&a=1").forEach((value, name) => {
    order.push(name + value);
  });
  deep(order, ["b2", "a1"]);
});

test("structuredClone copies values, cycles, and shared buffers", (web) => {
  const shared = new Uint8Array([1, 2, 3, 4]);
  const source = {
    date: new Date(5),
    map: new Map<unknown, unknown>([["k", { v: 1 }]]),
    set: new Set([1, 2]),
    regexp: /a+/gi,
    big: 10n,
    left: shared.subarray(1, 3),
    right: new Uint16Array(shared.buffer, 2, 1),
    nested: [undefined, null, NaN, -0],
    self: null as unknown,
  };
  source.self = source;
  const copy = web.structuredClone(source);
  ok(copy !== source && copy.self === copy, "the cycle is preserved");
  equal(copy.date.getTime(), 5);
  deep(copy.map.get("k"), { v: 1 });
  ok(copy.map.get("k") !== source.map.get("k"), "nested values are copied");
  deep([...copy.set], [1, 2]);
  equal(copy.regexp.flags, "gi");
  equal(copy.big, 10n);
  ok(copy.left.buffer === copy.right.buffer, "views share one copied buffer");
  ok(copy.left.buffer !== shared.buffer, "the buffer is copied");
  deep([...copy.left], [2, 3]);
  equal(copy.nested.length, 4);
  equal(Object.is(copy.nested[3], -0), true);
  equal(Number.isNaN(copy.nested[2]), true);
});

test("structuredClone handles errors, rejects functions, and flattens class instances", (web) => {
  const error = web.structuredClone(new RangeError("too far"));
  ok(error instanceof RangeError, "the error type is kept");
  equal(error.message, "too far");
  equal(
    Object.hasOwn(web.structuredClone(Reflect.construct(Error, [])), "message"),
    false,
    "an empty Error stays empty",
  );
  throws(() => web.structuredClone({ run: () => 1 }), "DataCloneError");
  throws(() => web.structuredClone(Symbol("s")), "DataCloneError");
  class Point {
    x = 1;
  }
  const point = web.structuredClone(new Point());
  deep(point, { x: 1 });
  ok(!(point instanceof Point), "class instances become plain objects");
});

test("structuredClone transfers buffers", (web) => {
  const buffer = new Uint8Array([9, 8]).buffer;
  const moved = web.structuredClone({ buffer }, { transfer: [buffer] });
  equal(buffer.byteLength, 0);
  deep([...new Uint8Array(moved.buffer)], [9, 8]);
});

test("structuredClone keeps resizable buffers and rejects out-of-bounds views", (web) => {
  const buffer = new ArrayBuffer(16, { maxByteLength: 64 });
  const copy = web.structuredClone(buffer);
  equal(copy.resizable, true);
  equal(copy.maxByteLength, 64);
  const tracking = web.structuredClone(new Uint8Array(buffer));
  tracking.buffer.resize(32);
  equal(tracking.length, 32, "a length-tracking view keeps tracking");
  const fixed = web.structuredClone(new Uint8Array(buffer, 0, 16));
  fixed.buffer.resize(32);
  equal(fixed.length, 16, "a fixed-length view stays fixed");
  const data = web.structuredClone(new DataView(buffer, 4));
  data.buffer.resize(32);
  equal(data.byteLength, 28, "a length-tracking DataView keeps tracking");
  equal(buffer.byteLength, 16, "cloning leaves the source buffer alone");
  const moved = web.structuredClone(new Uint8Array(buffer), {
    transfer: [buffer],
  });
  equal(buffer.byteLength, 0);
  equal(moved.buffer.maxByteLength, 64);
  const shrunk = new ArrayBuffer(16, { maxByteLength: 64 });
  const typed = new Uint8Array(shrunk, 8);
  const view = new DataView(shrunk, 8);
  shrunk.resize(0);
  throws(() => web.structuredClone(typed), "DataCloneError");
  throws(() => web.structuredClone(view), "DataCloneError");
  throws(
    () => web.structuredClone(typed, { transfer: [shrunk] }),
    "DataCloneError",
  );
});

test("structuredClone rejects URLs, headers, requests, responses, forms, and streams", (web) => {
  for (const value of [
    new web.URL("https://example.com/"),
    new web.URLSearchParams("a=1"),
    new web.Headers({ a: "1" }),
    new web.Request("https://example.com/"),
    new web.Response("body"),
    new web.FormData(),
    new web.ReadableStream(),
    new web.WritableStream(),
    new web.TransformStream(),
  ])
    throws(() => web.structuredClone({ value }), "DataCloneError");
});

hostTest(
  "structuredClone rejects events, event targets, and the other host objects",
  (web) => {
    class Target extends web.EventTarget {}
    for (const value of [
      new web.Event("ping"),
      new web.CustomEvent("ping", { detail: 1 }),
      new web.EventTarget(),
      new Target(),
      new web.AbortController(),
      web.AbortSignal.abort(),
      new web.TextEncoder(),
      new web.TextDecoder(),
      new web.TextEncoderStream(),
      new web.TextDecoderStream(),
      web.crypto,
      web.navigator,
      web.performance,
      host(web).sessionStorage,
      host(web).matchMedia("(min-width: 1px)"),
    ])
      throws(() => web.structuredClone([value]), "DataCloneError");
    const error = web.structuredClone(
      new web.DOMException("gone", "AbortError"),
    );
    equal(error.name, "AbortError");
    equal(web.structuredClone(new web.Blob(["a"])).size, 1);
  },
);

test("Blob and File store bytes, types, and names", async (web) => {
  const blob = new web.Blob(
    ["héllo ", new Uint8Array([0x77]), new web.Blob(["orld"])],
    { type: "Text/Plain" },
  );
  equal(blob.size, 12);
  equal(blob.type, "text/plain");
  equal(await blob.text(), "héllo world");
  equal(await blob.slice(7).text(), "world");
  equal(await blob.slice(-5, -1, "x/y").text(), "worl");
  equal(blob.slice(0, 1, "X/Y").type, "x/y");
  equal(new Uint8Array(await blob.arrayBuffer())[0], 0x68);
  equal(new web.Blob(["x"], { type: "a\u{E9}" }).type, "");
  const letters = new web.Blob(["abcd"]);
  equal(await letters.slice(1.5).text(), "cd");
  equal(await letters.slice(0, 2.5).text(), "ab");
  equal(await letters.slice(0, 3.5).text(), "abcd");
  equal(letters.slice(0, 0, null as never).type, "null");
  const byob = letters.stream().getReader({ mode: "byob" });
  const chunk = await byob.read(new Uint8Array(8));
  deep([...(chunk.value ?? [])], [0x61, 0x62, 0x63, 0x64]);
  const end = await byob.read(new Uint8Array(8));
  ok(end.done, "the BYOB read ends");
  const file = new web.File(["data"], "notes.txt", {
    type: "text/plain",
    lastModified: 42,
  });
  equal(file.name, "notes.txt");
  equal(file.lastModified, 42);
  ok(file instanceof web.Blob, "a File is a Blob");
  ok(
    Math.abs(new web.File([], "now").lastModified - Date.now()) < 5000,
    "lastModified defaults to now",
  );
  const reader = blob.stream().getReader();
  let read = "";
  for (
    let result = await reader.read();
    !result.done;
    result = await reader.read()
  )
    read += new web.TextDecoder().decode(result.value);
  equal(read, "héllo world");
});

hostTest(
  "files from the host read their bytes lazily and work as blobs",
  async (web, server) => {
    ok(web.host, "the host makes files");
    const file = web.host.file("héllo world", "notes.txt", "Text/Plain");
    ok(file instanceof web.File, "a host file is a File");
    ok(file instanceof web.Blob, "a host file is a Blob");
    equal(file.name, "notes.txt");
    equal(file.type, "text/plain");
    equal(file.size, 12);
    equal(await file.text(), "héllo world");
    equal(new Uint8Array(await file.arrayBuffer())[0], 0x68);
    const bytes = await file.bytes();
    equal(bytes.length, 12);
    const part = file.slice(7, -1, "text/x");
    equal(part.size, 4);
    equal(part.type, "text/x");
    equal(await part.text(), "worl");
    equal(await part.slice(1, 3).text(), "or");
    equal(await file.slice(-5).text(), "world");
    equal(await file.slice(7.5).text(), "orld");
    equal(file.slice(20).size, 0);
    equal(file.slice(5, 2).size, 0);
    equal(await new web.Blob([file, "!"]).text(), "héllo world!");
    equal(await new web.Blob([part]).text(), "worl");
    const copy = web.structuredClone(file);
    equal(copy.name, "notes.txt");
    equal(await copy.text(), "héllo world");
    const reader = file.stream().getReader();
    let read = "";
    for (
      let result = await reader.read();
      !result.done;
      result = await reader.read()
    )
      read += new web.TextDecoder().decode(result.value);
    equal(read, "héllo world");
    const form = new web.FormData();
    form.append("upload", file);
    equal((form.get("upload") as File).name, "notes.txt");
    const response = await web.fetch(`${server.http}/echo`, {
      method: "POST",
      body: file,
    });
    const echoed = (await response.json()) as {
      body: string;
      headers: Record<string, string>;
    };
    equal(echoed.body, "héllo world");
    equal(echoed.headers["content-type"], "text/plain");
    const url = web.URL.createObjectURL(file);
    const other = web.URL.createObjectURL(new web.Blob(["x"]));
    ok(url.startsWith("blob:"), "an object URL is a blob: URL");
    ok(url !== other, "each object URL is new");
    const fetched = await web.fetch(`${url}#part`);
    equal(fetched.status, 200);
    equal(fetched.url, url);
    equal(fetched.headers.get("content-type"), "text/plain");
    equal(fetched.headers.get("content-length"), String(file.size));
    equal(await fetched.text(), "héllo world");
    const fetchedOther = await web.fetch(other);
    equal(await fetchedOther.text(), "x");
    await rejects(web.fetch(url, { method: "POST", body: "x" }), "TypeError");
    web.URL.revokeObjectURL(url);
    web.URL.revokeObjectURL(other);
    web.URL.revokeObjectURL("blob:unknown");
    await rejects(web.fetch(url), "TypeError");
  },
);

test("FormData keeps entries and turns blobs into files", async (web) => {
  const form = new web.FormData();
  form.append("a", "1");
  form.append("a", "2");
  form.append("file", new web.Blob(["x"], { type: "text/plain" }));
  form.append("named", new web.Blob(["y"]), "y.bin");
  equal(form.get("a"), "1");
  deep(form.getAll("a"), ["1", "2"]);
  const file = form.get("file") as File;
  equal(file.name, "blob");
  equal(file.type, "text/plain");
  equal((form.get("named") as File).name, "y.bin");
  form.set("a", "3");
  deep(form.getAll("a"), ["3"]);
  form.delete("named");
  equal(form.has("named"), false);
  deep(collect(form.keys()), ["a", "file"]);
  equal(await file.text(), "x");
});

test("Headers normalize names, combine values, and sort", (web) => {
  const headers = new web.Headers({ "X-B": "2", "x-a": " 1 " });
  headers.append("X-A", "3");
  headers.append("Set-Cookie", "a=1");
  headers.append("set-cookie", "b=2");
  equal(headers.get("x-a"), "1, 3");
  equal(headers.get("X-B"), "2");
  equal(headers.get("set-cookie"), "a=1, b=2");
  deep(headers.getSetCookie(), ["a=1", "b=2"]);
  deep(
    [...headers],
    [
      ["set-cookie", "a=1"],
      ["set-cookie", "b=2"],
      ["x-a", "1, 3"],
      ["x-b", "2"],
    ],
  );
  headers.set("x-a", "4");
  headers.delete("X-B");
  deep(collect(headers.keys()), ["set-cookie", "set-cookie", "x-a"]);
  throws(() => new web.Headers({ "bad name": "x" }), "TypeError");
  throws(() => headers.set("x", "a\nb"), "TypeError");
  deep([...new web.Headers([["a", "1"]])], [["a", "1"]]);
});

test("Request normalizes methods, bodies, and defaults", async (web) => {
  const request = new web.Request("https://example.com/a?b#c", {
    method: "post",
    body: "hi",
  });
  equal(request.method, "POST");
  equal(request.url, "https://example.com/a?b#c");
  equal(request.headers.get("content-type"), "text/plain;charset=UTF-8");
  equal(request.redirect, "follow");
  equal(request.credentials, "same-origin");
  ok("credentials" in web.Request.prototype, "credentials is on the prototype");
  equal(request.cache, "default");
  equal(request.mode, "cors");
  equal(request.signal.aborted, false);
  equal(new web.Request("https://x", { method: "patch" }).method, "patch");
  const clone = request.clone();
  equal(await request.text(), "hi");
  equal(request.bodyUsed, true);
  equal(await clone.text(), "hi");
  throws(
    () => new web.Request("https://x", { method: "GET", body: "no" }),
    "TypeError",
  );
  throws(() => new web.Request("https://user:pw@x"), "TypeError");
  throws(() => new web.Request("not a url"), "TypeError");
  throws(() => new web.Request("https://x", { method: "TRACE" }), "TypeError");
  const params = new web.Request("https://x", {
    method: "PUT",
    body: new web.URLSearchParams("a=1"),
  });
  equal(
    params.headers.get("content-type"),
    "application/x-www-form-urlencoded;charset=UTF-8",
  );
  const controller = new web.AbortController();
  const signaled = new web.Request("https://x", { signal: controller.signal });
  controller.abort();
  equal(signaled.signal.aborted, true);
});

test("Response reads bodies once and clones", async (web) => {
  const response = new web.Response('{"a":1}', {
    status: 201,
    statusText: "Made",
    headers: { "x-y": "z" },
  });
  equal(response.status, 201);
  equal(response.statusText, "Made");
  equal(response.ok, true);
  equal(response.type, "default");
  equal(response.headers.get("content-type"), "text/plain;charset=UTF-8");
  const clone = response.clone();
  deep(await response.json(), { a: 1 });
  await rejects(response.text(), "TypeError");
  equal(await clone.text(), '{"a":1}');
  const bytes = await new web.Response(new Uint8Array([1, 2])).arrayBuffer();
  equal(bytes.byteLength, 2);
  const typed = await new web.Response("blob", {
    headers: { "content-type": "text/x" },
  }).blob();
  equal(typed.type, "text/x");
  equal(new web.Response(null, { status: 204 }).body, null);
  throws(() => new web.Response("x", { status: 204 }), "TypeError");
  throws(() => new web.Response("x", { status: 99 }), "RangeError");
  equal(new web.Response().status, 200);
  equal(await new web.Response().text(), "");
});

test("Response static helpers", async (web) => {
  const error = web.Response.error();
  equal(error.type, "error");
  equal(error.status, 0);
  const redirect = web.Response.redirect("https://example.com/next", 301);
  equal(redirect.status, 301);
  equal(redirect.headers.get("location"), "https://example.com/next");
  throws(() => web.Response.redirect("https://example.com", 200), "RangeError");
  const json = web.Response.json({ ok: true }, { status: 202 });
  equal(json.status, 202);
  equal(json.headers.get("content-type"), "application/json");
  deep(await json.json(), { ok: true });
  const problem = web.Response.json(
    { title: "Not found" },
    { headers: { "Content-Type": "application/problem+json" } },
  );
  equal(problem.headers.get("content-type"), "application/problem+json");
  const listed = web.Response.json(1, {
    headers: [["content-type", "application/vnd.api+json"]],
  });
  equal(listed.headers.get("content-type"), "application/vnd.api+json");
  const other = web.Response.json(1, { headers: { "x-id": "1" } });
  equal(other.headers.get("content-type"), "application/json");
  equal(other.headers.get("x-id"), "1");
});

test("Response bodies stream and parse form data", async (web) => {
  const reader = new web.Response("streamed").body?.getReader();
  ok(reader, "the body is a stream");
  let text = "";
  for (
    let result = await reader.read();
    !result.done;
    result = await reader.read()
  )
    text += new web.TextDecoder().decode(result.value);
  equal(text, "streamed");
  const form = new web.FormData();
  form.append("name", "Ada\nLovelace");
  form.append("file", new web.File(["bytes"], "f.txt", { type: "text/plain" }));
  const multipart = new web.Response(form);
  ok(
    multipart.headers
      .get("content-type")
      ?.startsWith("multipart/form-data; boundary="),
    "multipart content type",
  );
  const parsed = await multipart.formData();
  equal(parsed.get("name"), "Ada\r\nLovelace");
  const file = parsed.get("file") as File;
  equal(file.name, "f.txt");
  equal(file.type, "text/plain");
  equal(await file.text(), "bytes");
  const encoded = await new web.Response(
    new web.URLSearchParams("a=1&b=two"),
  ).formData();
  equal(encoded.get("b"), "two");
});

type Echo = {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: string;
};

test("fetch GETs JSON and exposes the response", async (web, server) => {
  const response = await web.fetch(`${server.http}/json`);
  equal(response.status, 200);
  equal(response.statusText, "OK");
  equal(response.ok, true);
  equal(response.type, "basic");
  equal(response.url, `${server.http}/json`);
  equal(response.redirected, false);
  equal(response.headers.get("content-type"), "application/json");
  deep(await response.json(), { ok: true, list: [1, 2, 3] });
});

test("fetch sends methods, headers, and text bodies", async (web, server) => {
  const response = await web.fetch(`${server.http}/echo?q=1`, {
    method: "PUT",
    headers: { "X-Custom": "yes", "Content-Type": "text/plain" },
    body: "hello ü",
  });
  const echo = (await response.json()) as Echo;
  equal(echo.method, "PUT");
  equal(echo.path, "/echo?q=1");
  equal(echo.headers["x-custom"], "yes");
  equal(echo.headers["content-type"], "text/plain");
  equal(echo.body, "hello ü");
});

test("fetch sends JSON, URLSearchParams, and FormData bodies", async (web, server) => {
  const jsonResponse = await web.fetch(`${server.http}/echo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ a: 1 }),
  });
  const json = (await jsonResponse.json()) as Echo;
  equal(json.body, '{"a":1}');
  const paramsResponse = await web.fetch(`${server.http}/echo`, {
    method: "POST",
    body: new web.URLSearchParams({ a: "1 2" }),
  });
  const params = (await paramsResponse.json()) as Echo;
  equal(
    params.headers["content-type"],
    "application/x-www-form-urlencoded;charset=UTF-8",
  );
  equal(params.body, "a=1+2");
  const form = new web.FormData();
  form.append("field", "value");
  const multipartResponse = await web.fetch(`${server.http}/echo`, {
    method: "POST",
    body: form,
  });
  const multipart = (await multipartResponse.json()) as Echo;
  ok(
    multipart.headers["content-type"]?.startsWith(
      "multipart/form-data; boundary=",
    ),
    "multipart content type",
  );
  ok(
    multipart.body.includes(
      'Content-Disposition: form-data; name="field"\r\n\r\nvalue\r\n',
    ),
    "multipart body",
  );
});

test("fetch uploads and downloads binary bodies", async (web, server) => {
  const bytes = new Uint8Array(70_000);
  for (let index = 0; index < bytes.length; index++) bytes[index] = index % 251;
  const response = await web.fetch(`${server.http}/mirror`, {
    method: "POST",
    body: bytes,
  });
  equal(response.headers.get("content-type"), "application/octet-stream");
  const received = new Uint8Array(await response.arrayBuffer());
  equal(received.length, bytes.length);
  equal(
    received.every((byte, index) => byte === bytes[index]),
    true,
  );
  const downloadResponse = await web.fetch(`${server.http}/bytes?n=300`);
  const download = new Uint8Array(await downloadResponse.arrayBuffer());
  equal(download.length, 300);
  equal(download[299], 299 % 256);
  const blobResponse = await web.fetch(`${server.http}/bytes?n=10`);
  const blob = await blobResponse.blob();
  equal(blob.size, 10);
  equal(blob.type, "application/octet-stream");
});

test("fetch reports HTTP errors without rejecting", async (web, server) => {
  const missing = await web.fetch(`${server.http}/status/404`);
  equal(missing.status, 404);
  equal(missing.ok, false);
  equal(missing.statusText, "Not Found");
  equal(await missing.text(), "status 404");
  const empty = await web.fetch(`${server.http}/status/204`);
  equal(empty.status, 204);
  equal(empty.body, null);
  const unavailable = await web.fetch(`${server.http}/status/503`);
  equal(unavailable.statusText, "Service Unavailable");
});

test("fetch follows and refuses redirects", async (web, server) => {
  const followed = await web.fetch(`${server.http}/redirect?to=/json`);
  equal(followed.status, 200);
  equal(followed.redirected, true);
  equal(followed.url, `${server.http}/json`);
  await rejects(
    web.fetch(`${server.http}/redirect?to=/json`, { redirect: "error" }),
    "TypeError",
  );
});

hostTest(
  "fetch answers redirect: manual with an opaque redirect",
  async (web, server) => {
    const manual = await web.fetch(`${server.http}/redirect?to=/json`, {
      redirect: "manual",
    });
    equal(manual.type, "opaqueredirect");
    equal(manual.status, 0);
    equal(manual.ok, false);
    equal(manual.url, `${server.http}/redirect?to=/json`);
    equal(manual.headers.get("location"), null);
    equal(manual.body, null);
  },
);

test("fetch exposes response headers", async (web, server) => {
  const response = await web.fetch(`${server.http}/headers`);
  equal(response.headers.get("x-one"), "1");
  equal(response.headers.get("X-Two"), "two");
  throws(() => response.headers.set("x-one", "2"), "TypeError");
});

test("fetch returns each Set-Cookie header separately", async (web, server) => {
  const response = await web.fetch(`${server.http}/cookies`);
  deep(response.headers.getSetCookie(), [
    "first=1; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "second=2; Path=/; Max-Age=0",
  ]);
  equal(
    response.headers.get("set-cookie"),
    "first=1; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT, second=2; Path=/; Max-Age=0",
  );
});

test("fetch streams response bodies as they arrive", async (web, server) => {
  const response = await web.fetch(`${server.http}/stream`);
  const reader = response.body?.getReader();
  ok(reader, "the body is a stream");
  const chunks: Array<string> = [];
  const decoder = new web.TextDecoder();
  for (
    let result = await reader.read();
    !result.done;
    result = await reader.read()
  ) {
    chunks.push(decoder.decode(result.value, { stream: true }));
  }
  equal(chunks.join(""), "one\ntwo\nthree\n");
  ok(
    chunks.length >= 2,
    `expected several chunks, got ${String(chunks.length)}`,
  );
});

test("fetch delivers nosniff plain-text chunks as they arrive", async (web, server) => {
  const response = await web.fetch(
    `${server.http}/stream?slow&type=plain&nosniff`,
  );
  const reader = response.body?.getReader();
  ok(reader, "the body is a stream");
  const first = await reader.read();
  equal(new web.TextDecoder().decode(first.value), "one\n");
  const later = async (): Promise<string> => {
    await delay(0);
    return "pending";
  };
  const second = await Promise.race([reader.read(), later()]);
  equal(second, "pending", "the first chunk arrived before the second");
  await reader.cancel();
});

test("fetch aborts before and during a request", async (web, server) => {
  await rejects(
    web.fetch(`${server.http}/json`, { signal: web.AbortSignal.abort() }),
    "AbortError",
  );
  const controller = new web.AbortController();
  const pending = web.fetch(`${server.http}/slow`, {
    signal: controller.signal,
  });
  setTimeout(() => controller.abort(), 20);
  await rejects(pending, "AbortError");
  await rejects(
    web.fetch(`${server.http}/slow`, { signal: web.AbortSignal.timeout(30) }),
    "TimeoutError",
  );
  const headersFirst = new web.AbortController();
  const response = await web.fetch(`${server.http}/stream?slow=1`, {
    signal: headersFirst.signal,
  });
  const reading = response.text();
  headersFirst.abort();
  await rejects(reading, "AbortError");
});

test("fetch rejects bad URLs, unsupported schemes, and network failures", async (web, server) => {
  await rejects(web.fetch("not a url"), "TypeError");
  await rejects(web.fetch("ftp://example.com/file"), "TypeError");
  const closed = server.http.replace(/:\d+$/, ":1");
  await rejects(web.fetch(`${closed}/json`), "TypeError");
});

test("fetch reads data URLs", async (web) => {
  const text = await web.fetch("data:,Hello%20there");
  equal(await text.text(), "Hello there");
  equal(text.headers.get("content-type"), "text/plain;charset=US-ASCII");
  const binary = await web.fetch(
    "data:application/octet-stream;base64,AAEC/w==",
  );
  deep([...new Uint8Array(await binary.arrayBuffer())], [0, 1, 2, 255]);
  equal(binary.headers.get("content-type"), "application/octet-stream");
});

async function open(
  web: Web,
  url: string,
  protocols?: Array<string>,
): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const socket = new web.WebSocket(url, protocols);
    socket.addEventListener("open", () => resolve(socket));
    socket.addEventListener("error", () =>
      reject(new Error("The WebSocket failed to open")),
    );
  });
}

async function next(socket: WebSocket): Promise<MessageEvent> {
  return new Promise((resolve) =>
    socket.addEventListener("message", (event) => resolve(event), {
      once: true,
    }),
  );
}

async function closed(socket: WebSocket): Promise<CloseEvent> {
  return new Promise((resolve) =>
    socket.addEventListener("close", (event) => resolve(event), { once: true }),
  );
}

function causeName(error: unknown): unknown {
  return error instanceof Error &&
    typeof error.cause === "object" &&
    error.cause != null &&
    "name" in error.cause
    ? error.cause.name
    : undefined;
}

hostTest(
  "fetch fails with timedOut when a timeout passes without a response",
  async (web, server) => {
    const error = await rejects(
      web.fetch(`${server.http}/slow`, { timeout: 200 }),
      "TypeError",
    );
    equal(causeName(error), "timedOut");
    const request = new web.Request(`${server.http}/slow`, { timeout: 200 });
    await rejects(web.fetch(request.clone()), "TypeError");
    const response = await web.fetch(`${server.http}/stream?slow`, {
      timeout: 300,
    });
    equal(causeName(await rejects(response.text(), "TypeError")), "timedOut");
    const ignored = await web.fetch(`${server.http}/json`, { timeout: -1 });
    equal(ignored.status, 200);
  },
);

test("WebSocket connects, echoes text, and closes cleanly", async (web, server) => {
  const socket = await open(web, `${server.ws}/ws`);
  equal(socket.readyState, web.WebSocket.OPEN);
  equal(socket.url, `${server.ws}/ws`);
  equal(socket.protocol, "");
  const reply = next(socket);
  socket.send("hello ü");
  const message = await reply;
  equal(message.data, "hello ü");
  const done = closed(socket);
  socket.close(1000, "done");
  equal(socket.readyState, web.WebSocket.CLOSING);
  const event = await done;
  equal(event.code, 1000);
  equal(event.reason, "done");
  equal(event.wasClean, true);
  equal(socket.readyState, web.WebSocket.CLOSED);
});

test("WebSocket echoes binary as blobs or array buffers", async (web, server) => {
  const socket = await open(web, `${server.ws}/ws`);
  equal(socket.binaryType, "blob");
  let reply = next(socket);
  socket.send(new Uint8Array([1, 2, 3]));
  const blobMessage = await reply;
  const blob = blobMessage.data as Blob;
  deep([...new Uint8Array(await blob.arrayBuffer())], [1, 2, 3]);
  socket.binaryType = "arraybuffer";
  reply = next(socket);
  socket.send(new web.Blob([new Uint8Array([4, 5])]));
  const bufferMessage = await reply;
  const buffer = bufferMessage.data as ArrayBuffer;
  ok(buffer instanceof ArrayBuffer, "the message is an ArrayBuffer");
  deep([...new Uint8Array(buffer)], [4, 5]);
  const done = closed(socket);
  socket.close();
  const event = await done;
  equal(event.code, 1005);
});

test("WebSocket negotiates protocols and reports server closes", async (web, server) => {
  const socket = await open(web, `${server.ws}/ws`, ["chat", "superchat"]);
  equal(socket.protocol, "chat");
  const done = closed(socket);
  socket.send("close");
  const event = await done;
  equal(event.code, 4000);
  equal(event.reason, "bye");
  equal(event.wasClean, true);
});

test("WebSocket validates URLs, protocols, sends, and close codes", async (web, server) => {
  throws(() => new web.WebSocket("ftp://example.com"), "SyntaxError");
  throws(() => new web.WebSocket(`${server.ws}/ws#frag`), "SyntaxError");
  throws(() => new web.WebSocket(`${server.ws}/ws`, ["a", "a"]), "SyntaxError");
  const socket = new web.WebSocket(`${server.http}/ws`);
  equal(socket.url, `${server.ws}/ws`);
  equal(socket.readyState, web.WebSocket.CONNECTING);
  throws(() => socket.send("early"), "InvalidStateError");
  throws(() => socket.close(1001), "InvalidAccessError");
  throws(() => socket.close(1000, "x".repeat(124)), "SyntaxError");
  await new Promise((resolve) => socket.addEventListener("open", resolve));
  const done = closed(socket);
  socket.close(4001);
  const event = await done;
  equal(event.code, 4001);
});

test("WebSocket receives messages larger than 1 MiB", async (web, server) => {
  const socket = await open(web, `${server.ws}/ws`);
  const reply = next(socket);
  socket.send(`big ${String(4 * 1024 * 1024)}`);
  const message = await reply;
  equal((message.data as string).length, 4 * 1024 * 1024);
  const done = closed(socket);
  socket.close();
  await done;
});

hostTest(
  "WebSocket closes with 1009 when a message is larger than 16 MiB",
  async (web, server) => {
    const socket = await open(web, `${server.ws}/ws`);
    let isErrored = false;
    socket.addEventListener("error", () => (isErrored = true));
    const done = closed(socket);
    socket.send(`big ${String(16 * 1024 * 1024 + 1)}`);
    const event = await done;
    equal(isErrored, true);
    equal(event.code, 1009);
    equal(event.wasClean, false);
    equal(socket.readyState, web.WebSocket.CLOSED);
  },
);

test("WebSocket fires error and close when the connection fails", async (web, server) => {
  const socket = new web.WebSocket(server.ws.replace(/:\d+$/, ":1"));
  let isErrored = false;
  socket.addEventListener("error", () => (isErrored = true));
  const event = await closed(socket);
  equal(isErrored, true);
  equal(event.code, 1006);
  equal(event.wasClean, false);
});

hostTest(
  "fetch sends an Origin header and sends cookies only when credentials allow them",
  async (web, server) => {
    const cookie = await web.fetch(`${server.http}/cookie`, {
      credentials: "include",
    });
    await cookie.text();
    const echo = async (init: RequestInit): Promise<Record<string, string>> => {
      const response = await web.fetch(`${server.http}/echo`, init);
      return ((await response.json()) as { headers: Record<string, string> })
        .headers;
    };
    const included = await echo({
      credentials: "include",
      headers: { Origin: "https://app.example" },
    });
    equal(included.origin, "https://app.example");
    equal(included.cookie, "swiftui_test=kept");
    const byDefault = await echo({});
    const sameOrigin = await echo({ credentials: "same-origin" });
    const omitted = await echo({ credentials: "omit" });
    equal(byDefault.cookie, undefined);
    equal(sameOrigin.cookie, undefined);
    equal(omitted.cookie, undefined);
  },
);

hostTest(
  "fetch merges, replaces, and expires the cookies that responses set",
  async (web, server) => {
    const setCookie = async (name: string, value: string): Promise<void> => {
      const query = new web.URLSearchParams({ name, value });
      const response = await web.fetch(`${server.http}/set-cookie?${query}`, {
        credentials: "include",
      });
      await response.text();
    };
    const sent = async (): Promise<Array<string>> => {
      const response = await web.fetch(`${server.http}/echo`, {
        credentials: "include",
      });
      const { headers } = (await response.json()) as {
        headers: Record<string, string>;
      };
      return (headers.cookie ?? "")
        .split("; ")
        .filter((pair) => pair.startsWith("merge_"))
        .toSorted((left, right) => left.localeCompare(right));
    };
    try {
      await setCookie("merge_flavor", "vanilla");
      await setCookie("merge_size", "large");
      deep(await sent(), ["merge_flavor=vanilla", "merge_size=large"]);
      await setCookie("merge_flavor", "mint");
      deep(await sent(), ["merge_flavor=mint", "merge_size=large"]);
      await setCookie("merge_size", "");
      deep(await sent(), ["merge_flavor=mint"]);
    } finally {
      await setCookie("merge_flavor", "");
      await setCookie("merge_size", "");
    }
    deep(await sent(), []);
  },
);

hostTest(
  "EventSource streams messages and named events, and reconnects with Last-Event-ID",
  async (web, server) => {
    const EventSourceCtor = eventSource(web);
    const source = new EventSourceCtor(`${server.http}/sse`);
    equal(source.readyState, EventSourceCtor.CONNECTING);
    equal(source.url, `${server.http}/sse`);
    equal(source.withCredentials, false);
    let opens = 0;
    let errors = 0;
    source.addEventListener("open", () => opens++);
    source.addEventListener("error", () => errors++);
    const events = await new Promise<Array<MessageEvent<string>>>((resolve) => {
      const received: Array<MessageEvent<string>> = [];
      const listener = (event: Event): void => {
        received.push(event as MessageEvent<string>);
        if (received.length !== 5) {
          return;
        }

        source.close();
        resolve(received);
      };
      source.addEventListener("message", listener);
      source.addEventListener("named", listener);
      source.addEventListener("blank", listener);
    });
    deep(
      events.map((event) => [event.type, event.data, event.lastEventId]),
      [
        ["message", "hello", "1"],
        ["named", "a\nb", "2"],
        ["message", "split\ncrlf", "2"],
        ["blank", "", "2"],
        ["message", "resumed", "3"],
      ],
    );
    equal(opens, 2, "the connection reopens after the stream ends");
    equal(errors, 1);
    equal(source.readyState, EventSourceCtor.CLOSED);
  },
);

hostTest(
  "EventSource fails without reconnecting on an HTTP error or another content type",
  async (web, server) => {
    const EventSourceCtor = eventSource(web);
    for (const path of ["/status/500", "/json"]) {
      const source = new EventSourceCtor(`${server.http}${path}`);
      let isOpened = false;
      source.addEventListener("open", () => (isOpened = true));
      await new Promise((resolve) =>
        source.addEventListener("error", resolve, { once: true }),
      );
      await delay(30);
      equal(source.readyState, EventSourceCtor.CLOSED, path);
      equal(isOpened, false, path);
    }
  },
);

hostTest(
  "EventSource close stops delivery, and bad URLs throw",
  async (web, server) => {
    const EventSourceCtor = eventSource(web);
    throws(() => new EventSourceCtor("not a url"), "SyntaxError");
    const source = new EventSourceCtor(`${server.http}/stream?slow`);
    await new Promise((resolve) =>
      source.addEventListener("open", resolve, { once: true }),
    );
    let messages = 0;
    source.addEventListener("message", () => messages++);
    source.close();
    equal(source.readyState, EventSourceCtor.CLOSED);
    await delay(50);
    equal(messages, 0);
  },
);

test("crypto.getRandomValues fills integer arrays", (web) => {
  const bytes = new Uint8Array(64);
  equal(web.crypto.getRandomValues(bytes), bytes);
  ok(
    bytes.some((byte) => byte !== 0),
    "random bytes",
  );
  const words = web.crypto.getRandomValues(new Uint32Array(8));
  ok(
    words.some((word) => word !== 0),
    "random words",
  );
  ok(
    web.crypto.getRandomValues(new BigUint64Array(2))[0] !== undefined,
    "BigInt arrays work",
  );
  throws(
    () => web.crypto.getRandomValues(new Uint8Array(65_537)),
    "QuotaExceededError",
  );
  const floats: unknown = new Float32Array(1);
  throws(
    () => web.crypto.getRandomValues(floats as Uint8Array<ArrayBuffer>),
    "TypeMismatchError",
  );
});

test("crypto.randomUUID returns unique version 4 UUIDs", (web) => {
  const ids = new Set(
    Array.from({ length: 50 }, () => web.crypto.randomUUID()),
  );
  equal(ids.size, 50);
  for (const id of ids)
    ok(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
        id,
      ),
      id,
    );
});

test("crypto.subtle.digest hashes with SHA-1 and SHA-2", async (web) => {
  const data = new web.TextEncoder().encode("abc");
  equal(
    hex(await web.crypto.subtle.digest("SHA-256", data)),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  equal(
    hex(await web.crypto.subtle.digest({ name: "SHA-1" }, data)),
    "a9993e364706816aba3e25717850c26c9cd0d89d",
  );
  const sha384 = await web.crypto.subtle.digest("sha-384", data);
  equal(sha384.byteLength, 48);
  equal(
    hex(await web.crypto.subtle.digest("SHA-512", data.buffer)),
    "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
  );
  await rejects(web.crypto.subtle.digest("MD5", data), "NotSupportedError");
});

test("performance entries are real classes that observers receive", async (web) => {
  const seen: Array<string> = [];
  const observer = new web.PerformanceObserver((list, self) => {
    for (const entry of list.getEntries())
      seen.push(`${entry.entryType} ${entry.name}`);
    equal(self, observer);
  });
  observer.observe({ entryTypes: ["mark", "measure"] });
  const mark = web.performance.mark("observed-start");
  ok(mark instanceof web.PerformanceMark, "a mark is a PerformanceMark");
  ok(mark instanceof web.PerformanceEntry, "a mark is a PerformanceEntry");
  const measure = web.performance.measure("observed", "observed-start");
  ok(
    measure instanceof web.PerformanceMeasure,
    "a measure is a PerformanceMeasure",
  );
  const made = new web.PerformanceMark("made", { startTime: 1, detail: 2 });
  deep([made.name, made.startTime, made.detail], ["made", 1, 2]);
  throws(() => Reflect.construct(web.PerformanceEntry, []), "TypeError");
  await delay(10);
  observer.disconnect();
  web.performance.mark("unobserved");
  await delay(10);
  deep(seen, ["mark observed-start", "measure observed"]);
  ok(
    web.PerformanceObserver.supportedEntryTypes.includes("mark"),
    "marks are supported",
  );
  web.performance.clearMarks();
  web.performance.clearMeasures();
});

test("performance measures time with marks and measures", async (web) => {
  const start = web.performance.now();
  ok(
    Math.abs(web.performance.timeOrigin + start - Date.now()) < 1000,
    "timeOrigin plus now is the wall clock",
  );
  web.performance.mark("suite-start", { detail: { step: 1 } });
  await delay(15);
  web.performance.mark("suite-end");
  const measure = web.performance.measure("suite", "suite-start", "suite-end");
  ok(measure.duration >= 10, `duration ${String(measure.duration)}`);
  equal(measure.entryType, "measure");
  const json: unknown = web.performance
    .getEntriesByName("suite-start")[0]
    ?.toJSON();
  deep(
    typeof json === "object" && json != null
      ? Reflect.get(json, "detail")
      : json,
    { step: 1 },
  );
  const since = web.performance.measure("since", {
    start: "suite-start",
    duration: 5,
  }).duration;
  ok(Math.abs(since - 5) < 1e-6, `duration ${String(since)}`);
  ok(web.performance.now() > start, "now is monotonic");
  throws(() => web.performance.measure("bad", "missing-mark"), "SyntaxError");
  web.performance.clearMarks("suite-start");
  equal(web.performance.getEntriesByName("suite-start").length, 0);
  web.performance.clearMeasures();
  equal(web.performance.getEntriesByType("measure").length, 0);
});

test("navigator reports languages", (web) => {
  ok(web.navigator.languages.length > 0, "at least one language");
  equal(web.navigator.language, web.navigator.languages[0]);
  for (const language of web.navigator.languages)
    ok(/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(language), language);
});

hostTest("window and self are the global object", (web) => {
  const { window, self, global } = host(web).globals;
  ok(window === global, "window");
  ok(self === global, "self");
});

hostTest("sessionStorage stores strings in memory", (web) => {
  const storage = host(web).sessionStorage;
  storage.clear();
  const number: unknown = 1;
  storage.setItem("n", number as string);
  equal(storage.getItem("n"), "1");
  equal(Reflect.get(storage, "n"), "1");
  Reflect.set(storage, "p", "q");
  equal(storage.getItem("p"), "q");
  equal(storage.length, 2);
  equal(storage.key(0), "n");
  equal(storage.key(5), null);
  deep(Object.keys(storage), ["n", "p"]);
  storage.removeItem("n");
  equal(storage.getItem("n"), null);
  storage.clear();
  equal(storage.length, 0);
});

hostTest("sessionStorage throws QuotaExceededError past 5 MB", (web) => {
  const storage = host(web).sessionStorage;
  storage.clear();
  storage.setItem("small", "kept");
  let caught: unknown = null;
  try {
    storage.setItem("big", "x".repeat(5 * 1024 * 1024));
  } catch (error) {
    caught = error;
  }
  equal((caught as { name?: unknown } | null)?.name, "QuotaExceededError");
  equal(storage.getItem("big"), null);
  equal(storage.getItem("small"), "kept");
  storage.setItem("small", "x".repeat(1024));
  equal(storage.getItem("small")?.length, 1024);
  storage.clear();
});

hostTest(
  "navigator.onLine and online and offline events follow the host",
  (web) => {
    const environment = host(web);
    const events: Array<string> = [];
    const listener = (event: Event): void => void events.push(event.type);
    environment.addEventListener("online", listener);
    environment.addEventListener("offline", listener);
    environment.setEnvironment({ onLine: false });
    equal(environment.onLine(), false);
    environment.setEnvironment({ onLine: false });
    environment.setEnvironment({ onLine: true });
    equal(environment.onLine(), true);
    environment.removeEventListener("online", listener);
    environment.removeEventListener("offline", listener);
    deep(events, ["offline", "online"]);
  },
);

hostTest(
  "matchMedia evaluates color scheme and motion queries and reports changes",
  (web) => {
    const environment = host(web);
    environment.setEnvironment({
      colorScheme: "light",
      systemColorScheme: "light",
      reduceMotion: false,
    });
    const dark = environment.matchMedia("(prefers-color-scheme: dark)");
    equal(dark.matches, false);
    equal(
      environment.matchMedia("(prefers-color-scheme: light)").matches,
      true,
    );
    equal(
      environment.matchMedia("(prefers-reduced-motion: no-preference)").matches,
      true,
    );
    equal(
      environment.matchMedia("screen and (prefers-reduced-motion: reduce)")
        .matches,
      false,
    );
    equal(
      environment.matchMedia("not all and (prefers-color-scheme: dark)")
        .matches,
      true,
    );
    equal(
      environment.matchMedia("(prefers-color-scheme: dark), (hover: none)")
        .matches,
      true,
    );
    equal(environment.matchMedia("(pointer: coarse)").matches, true);
    equal(environment.matchMedia("garbage").matches, false);
    const changes: Array<boolean> = [];
    const listener = (event: MediaQueryListEvent): void =>
      void changes.push(event.matches);
    dark.addEventListener("change", listener as (event: Event) => void);
    environment.setEnvironment({ systemColorScheme: "dark" });
    equal(dark.matches, true);
    environment.setEnvironment({ reduceMotion: true });
    environment.setEnvironment({ systemColorScheme: "light" });
    dark.removeEventListener("change", listener as (event: Event) => void);
    environment.setEnvironment({ systemColorScheme: "dark" });
    deep(changes, [true, false]);
    environment.setEnvironment({
      systemColorScheme: "light",
      reduceMotion: false,
    });
  },
);

hostTest(
  "matchMedia evaluates viewport queries and reports crossed breakpoints",
  (web) => {
    const environment = host(web);
    environment.setEnvironment({
      viewportWidth: 390,
      viewportHeight: 844,
      fontScale: 1,
      pixelRatio: 3,
    });
    const isMatching = (query: string): boolean =>
      environment.matchMedia(query).matches;
    const expected: Array<[string, boolean]> = [
      ["(min-width: 600px)", false],
      ["(max-width: 600px)", true],
      ["(width: 390px)", true],
      ["(min-width: 24em)", true],
      ["(min-width: 25rem)", false],
      ["(min-width: 0)", true],
      ["(width >= 40rem)", false],
      ["(width < 40rem)", true],
      ["(300px < width <= 390px)", true],
      ["(400px <= width)", false],
      ["(48rem > width)", true],
      ["(width)", true],
      ["(min-height: 800px)", true],
      ["(max-height: 43.75em)", false],
      ["(orientation: portrait)", true],
      ["(orientation: landscape)", false],
      ["(min-aspect-ratio: 1/2)", false],
      ["(max-aspect-ratio: 1 / 2)", true],
      ["(aspect-ratio < 1)", true],
      ["(min-resolution: 2dppx)", true],
      ["(resolution: 3x)", true],
      ["(min-resolution: 300dpi)", false],
      ["screen and (min-width: 300px) and (orientation: portrait)", true],
      ["not all and (min-width: 600px)", true],
      ["(min-width: 600px), (orientation: portrait)", true],
      ["(min-width: 10vw)", false],
      ["(scan: progressive)", false],
      ["not all and (scan: progressive)", false],
    ];
    for (const [query, value] of expected)
      equal(isMatching(query), value, query);
    environment.setEnvironment({ fontScale: 1.5 });
    equal(isMatching("(min-width: 24em)"), false);
    environment.setEnvironment({ fontScale: 1 });

    const wide = environment.matchMedia("(min-width: 600px)");
    const changes: Array<boolean> = [];
    const listener = (event: MediaQueryListEvent): void =>
      void changes.push(event.matches);
    wide.addEventListener("change", listener as (event: Event) => void);
    environment.setEnvironment({ viewportWidth: 700, viewportHeight: 400 });
    environment.setEnvironment({ viewportWidth: 800 });
    environment.setEnvironment({ viewportWidth: 390, viewportHeight: 844 });
    wide.removeEventListener("change", listener as (event: Event) => void);
    deep(changes, [true, false]);
  },
);

async function readText(
  stream: ReadableStream<string> | ReadableStream<Uint8Array>,
  web: Web,
): Promise<string> {
  const decoder = new web.TextDecoder();
  let text = "";
  for await (const chunk of stream)
    text +=
      typeof chunk === "string"
        ? chunk
        : decoder.decode(chunk, { stream: true });
  return text + decoder.decode();
}

test("ReadableStream queues chunks, applies backpressure, and closes", async (web) => {
  const pulls: Array<number | null> = [];
  let count = 0;
  const stream = new web.ReadableStream<number>(
    {
      pull(controller) {
        pulls.push(controller.desiredSize);
        controller.enqueue(++count);
        if (count === 4) controller.close();
      },
    },
    new web.CountQueuingStrategy({ highWaterMark: 2 }),
  );
  await delay(5);
  deep(pulls, [2, 1], "fills up to the high-water mark");
  const reader = stream.getReader();
  deep(await reader.read(), { done: false, value: 1 });
  deep(await reader.read(), { done: false, value: 2 });
  deep(await reader.read(), { done: false, value: 3 });
  deep(await reader.read(), { done: false, value: 4 });
  deep(await reader.read(), { done: true, value: undefined });
  await reader.closed;
  const failing = new web.ReadableStream({
    start(controller) {
      controller.error(new RangeError("broken"));
    },
  });
  await rejects(failing.getReader().read(), "RangeError");
  const strategy = new web.ByteLengthQueuingStrategy({ highWaterMark: 16 });
  equal(strategy.highWaterMark, 16);
  equal(strategy.size(new Uint8Array(5)), 5);
});

test("ReadableStream.from, async iteration, tee, and cancel", async (web) => {
  const Stream: typeof web.ReadableStream & {
    from?: <T>(iterable: Iterable<T>) => ReadableStream<T>;
  } = web.ReadableStream;
  ok(Stream.from != null, "ReadableStream.from exists");
  const from = Stream.from(["a", "b", "c"]);
  equal(await readText(from, web), "abc");
  ok(!from.locked, "iteration releases the lock");
  const [left, right] = new web.ReadableStream<string>({
    start(controller) {
      controller.enqueue("x");
      controller.enqueue("y");
      controller.close();
    },
  }).tee();
  equal(await readText(left, web), "xy");
  equal(await readText(right, web), "xy");
  let reason: unknown;
  const canceled = new web.ReadableStream({
    cancel(value) {
      reason = value;
    },
  });
  await canceled.cancel("done");
  equal(reason, "done");
  const locked = new web.ReadableStream();
  locked.getReader();
  throws(() => locked.getReader(), "TypeError");
  await rejects(locked.cancel(), "TypeError");
  let isReturned = false;
  const source = new web.ReadableStream<number>({
    pull(controller) {
      controller.enqueue(1);
    },
    cancel() {
      isReturned = true;
    },
  });
  const iterator = source.values();
  deep(await iterator.next(), { done: false, value: 1 });
  await iterator.return?.();
  ok(isReturned, "breaking out of the loop cancels the stream");
});

test("byte streams fill BYOB reads", async (web) => {
  const stream = new web.ReadableStream({
    type: "bytes",
    pull(controller) {
      const request = controller.byobRequest;
      if (request?.view == null) {
        controller.enqueue(new Uint8Array([9]));
        return;
      }
      const view = new Uint8Array(
        request.view.buffer,
        request.view.byteOffset,
        request.view.byteLength,
      );
      view.set([1, 2, 3].slice(0, view.length));
      request.respond(Math.min(3, view.length));
      controller.close();
    },
  });
  const reader = stream.getReader({ mode: "byob" });
  const result = await reader.read(new Uint8Array(8));
  ok(result.value != null, "a BYOB read returns a view");
  deep([...result.value], [1, 2, 3]);
  const last = await reader.read(new Uint8Array(8));
  ok(last.done, "then the stream is done");
  const blobReader = new web.Blob(["hey"]).stream().getReader({ mode: "byob" });
  const blobResult = await blobReader.read(new Uint8Array(2));
  deep([...(blobResult.value ?? [])], [104, 101]);
});

test("WritableStream writes in order, applies backpressure, and aborts", async (web) => {
  const written: Array<string> = [];
  let isClosed = false;
  const stream = new web.WritableStream<string>(
    {
      async write(chunk) {
        await delay(1);
        written.push(chunk);
      },
      close() {
        isClosed = true;
      },
    },
    { highWaterMark: 1 },
  );
  const writer = stream.getWriter();
  equal(writer.desiredSize, 1);
  void writer.write("a");
  equal(writer.desiredSize, 0, "a pending write fills the queue");
  await writer.ready;
  await writer.write("b");
  await writer.close();
  deep(written, ["a", "b"]);
  ok(isClosed, "the sink closes");
  let aborted: unknown;
  const abortable = new web.WritableStream({
    abort(reason) {
      aborted = reason;
    },
  });
  const abortWriter = abortable.getWriter();
  await abortWriter.abort("stop");
  equal(aborted, "stop");
  await rejects(abortWriter.write("late"));
  const failing = new web.WritableStream({
    write() {
      throw new RangeError("full");
    },
  });
  await rejects(failing.getWriter().write("x"), "RangeError");
});

test("TransformStream pipes, and pipeTo stops on an abort signal", async (web) => {
  const upper = new web.TransformStream<string, string>({
    transform(chunk, controller) {
      controller.enqueue(chunk.toUpperCase());
    },
    flush(controller) {
      controller.enqueue("!");
    },
  });
  const source = new web.ReadableStream<string>({
    start(controller) {
      controller.enqueue("hi ");
      controller.enqueue("there");
      controller.close();
    },
  });
  equal(await readText(source.pipeThrough(upper), web), "HI THERE!");
  const sink: Array<number> = [];
  await new web.ReadableStream<number>({
    start(controller) {
      controller.enqueue(1);
      controller.enqueue(2);
      controller.close();
    },
  }).pipeTo(
    new web.WritableStream({ write: (chunk) => void sink.push(chunk) }),
  );
  deep(sink, [1, 2]);
  const controller = new web.AbortController();
  const endless = new web.ReadableStream<number>({
    async pull(stream) {
      await delay(2);
      stream.enqueue(0);
    },
  });
  const piping = endless.pipeTo(new web.WritableStream(), {
    signal: controller.signal,
  });
  setTimeout(() => controller.abort(), 10);
  await rejects(piping, "AbortError");
});

test("TextDecoderStream and TextEncoderStream handle split characters", async (web) => {
  const encoder = new web.TextEncoderStream();
  equal(encoder.encoding, "utf-8");
  const encoderWriter = encoder.writable.getWriter();
  void encoderWriter.write(`a${String.fromCharCode(0xd8_3d)}`);
  void encoderWriter.write(`${String.fromCharCode(0xde_00)}b`);
  void encoderWriter.write(String.fromCharCode(0xd8_3d));
  void encoderWriter.close();
  const encoded: Array<number> = [];
  for await (const chunk of encoder.readable) encoded.push(...chunk);
  equal(hex(new Uint8Array(encoded)), "61f09f988062efbfbd");
  const decoder = new web.TextDecoderStream("utf-8", { fatal: false });
  equal(decoder.encoding, "utf-8");
  const decoderWriter = decoder.writable.getWriter();
  void decoderWriter.write(new Uint8Array([0x68, 0xf0, 0x9f]));
  void decoderWriter.write(new Uint8Array([0x98, 0x80, 0xe2]));
  void decoderWriter.close();
  equal(
    await readText(decoder.readable, web),
    `h${String.fromCodePoint(0x1_f6_00)}${String.fromCharCode(0xff_fd)}`,
  );
  const japanese = new web.TextDecoderStream("sjis");
  equal(japanese.encoding, "shift_jis");
  const japaneseWriter = japanese.writable.getWriter();
  void japaneseWriter.write(new Uint8Array([0x93]));
  void japaneseWriter.write(new Uint8Array([0xfa, 0x96]));
  void japaneseWriter.write(new Uint8Array([0x7b, 0x8c]));
  void japaneseWriter.close();
  equal(await readText(japanese.readable, web), "日本\u{FFFD}");
  const strict = new web.TextDecoderStream();
  const strictWriter: WritableStreamDefaultWriter<unknown> =
    strict.writable.getWriter();
  const reading = strict.readable.getReader().read();
  await rejects(strictWriter.write("text"), "TypeError");
  await rejects(reading, "TypeError");
});

test("A body is read once, through its stream or its methods", async (web) => {
  const tapped = new web.Response("hello");
  const stream = tapped.body;
  equal(await tapped.text(), "hello");
  equal(tapped.bodyUsed, true);
  equal(stream?.locked, true, "reading the body locks its stream");
  throws(() => stream?.getReader(), "TypeError");
  const read = new web.Response("hello");
  equal(await read.text(), "hello");
  equal(read.body?.locked, true, "the stream of a read body stays locked");
  const drained = new web.Response("hello");
  const reader = drained.body?.getReader();
  await reader?.read();
  reader?.releaseLock();
  equal(drained.bodyUsed, true);
  await rejects(drained.text(), "TypeError");
  const request = new web.Request("https://example.com/", {
    method: "POST",
    body: "sent",
  });
  const sent = request.body;
  equal(await request.text(), "sent");
  equal(sent?.locked, true);
  const first = new web.Request("https://example.com/", {
    method: "POST",
    body: "passed on",
  });
  const tap = first.body;
  const second = new web.Request(first);
  equal(first.bodyUsed, true);
  equal(await second.text(), "passed on");
  throws(() => tap?.getReader(), "TypeError");
  const original = new web.Response("hello");
  equal(original.body, original.body, "the body is one stream");
  const copy = original.clone();
  equal(await original.text(), "hello");
  equal(await copy.text(), "hello");
});

test("Response and Request bodies accept streams and report bodyUsed", async (web) => {
  const stream = (): ReadableStream<Uint8Array> =>
    new web.ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new web.TextEncoder().encode("from "));
        controller.enqueue(new web.TextEncoder().encode("a stream"));
        controller.close();
      },
    });
  equal(await new web.Response(stream()).text(), "from a stream");
  const response = new web.Response(stream());
  equal(response.bodyUsed, false);
  const reader = response.body?.getReader();
  ok(reader, "the body is the stream");
  await reader.read();
  equal(response.bodyUsed, true, "reading the body uses it");
  reader.releaseLock();
  await rejects(response.text(), "TypeError");
  const request = new web.Request("http://localhost/", {
    method: "POST",
    body: stream(),
    duplex: "half",
  } as RequestInit);
  equal(await request.text(), "from a stream");
  const piped = new web.Response("a\nb\n").body?.pipeThrough(
    new web.TextDecoderStream(),
  );
  ok(piped, "bodies pipe through a decoder");
  equal(await readText(piped, web), "a\nb\n");
  const byob = new web.Response("bytes").body?.getReader({ mode: "byob" });
  ok(byob, "bodies are byte streams");
  const result = await byob.read(new Uint8Array(3));
  equal(new web.TextDecoder().decode(result.value), "byt");
});

test("bodies follow the Fetch rules for empty, locked, and disturbed sources", async (web) => {
  const empty = new web.Response(undefined);
  equal(await empty.text(), "");
  equal(empty.bodyUsed, false, "a null body is never used");
  const bytes = await new web.Response(undefined).arrayBuffer();
  equal(bytes.byteLength, 0);
  const form = await new web.Response(new web.FormData()).formData();
  ok(form instanceof web.FormData);
  const multipart = {
    headers: { "content-type": 'multipart/form-data; boundary="b"' },
  };
  await rejects(new web.Response(undefined, multipart).formData(), "TypeError");
  const locked = new web.ReadableStream();
  locked.getReader();
  throws(() => new web.Response(locked), "TypeError");
  const disturbed = new web.ReadableStream({
    pull: (controller) => controller.enqueue(new Uint8Array()),
  });
  const reader = disturbed.getReader();
  await reader.read();
  reader.releaseLock();
  throws(() => new web.Response(disturbed), "TypeError");
});

hostTest("bodies serialize an empty FormData as no bytes", async (web) => {
  equal(await new web.Response(new web.FormData()).text(), "");
});

hostTest("a Request keeps its blob after the URL is revoked", async (web) => {
  const url = web.URL.createObjectURL(new web.Blob(["kept"]));
  const request = new web.Request(url);
  web.URL.revokeObjectURL(url);
  const response = await web.fetch(request);
  equal(await response.text(), "kept");
  const cloned = await web.fetch(request.clone());
  equal(await cloned.text(), "kept");
  await rejects(web.fetch(url), "TypeError");
});

function textStream(target: object): ReadableStream<string> {
  const method = Reflect.get(target, "textStream") as (
    this: object,
  ) => ReadableStream<string>;
  return method.call(target);
}

hostTest("Blob and bodies read as text streams", async (web) => {
  const chunks = textStream(new web.Blob(["hello ", "wörld"]));
  for await (const chunk of chunks) equal(chunk, "hello wörld");
  const response = new web.Response("from a body");
  const stream = textStream(response);
  equal(response.bodyUsed, true, "textStream uses the body right away");
  equal(await readText(stream, web), "from a body");
  throws(() => textStream(response), "TypeError");
  equal(await readText(textStream(new web.Response(null)), web), "");
});

test("fetch bodies pipe through TextDecoderStream line by line", async (web, server) => {
  const response = await web.fetch(`${server.http}/stream`);
  ok(response.body, "the response has a body");
  const lines: Array<string> = [];
  let buffer = "";
  const splitter = new web.TransformStream<string, string>({
    transform(chunk, controller) {
      buffer += chunk;
      const parts = buffer.split("\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) controller.enqueue(part);
    },
  });
  const lineStream = response.body
    .pipeThrough(new web.TextDecoderStream())
    .pipeThrough(splitter);
  for await (const line of lineStream) lines.push(line);
  deep(lines, ["one", "two", "three"]);
  equal(response.bodyUsed, true);
  const upload = new web.ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new web.TextEncoder().encode("streamed upload"));
      controller.close();
    },
  });
  const echo = await web.fetch(`${server.http}/echo`, {
    method: "POST",
    body: upload,
    duplex: "half",
  } as RequestInit);
  equal(((await echo.json()) as { body: string }).body, "streamed upload");
});

test("fetch hands a large body to a slow reader without losing bytes", async (web, server) => {
  const total = 4 * 1024 * 1024;
  const response = await web.fetch(
    `${server.http}/download?n=${String(total)}`,
  );
  const reader = response.body?.getReader();
  ok(reader, "the response has a body");
  let received = 0;
  let isIntact = true;
  for (let reads = 0; ; reads++) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    isIntact &&= value.every((byte) => byte === 7);
    if (reads % 4 === 0) await delay(1);
  }
  equal(received, total);
  equal(isIntact, true);
});

async function sha256Hex(
  web: Web,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const digest = new Uint8Array(
    await web.crypto.subtle.digest("SHA-256", bytes),
  );
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

test("fetch streams a ReadableStream request body as it reads it", async (web, server) => {
  const encoder = new web.TextEncoder();
  const chunks = [
    encoder.encode("first "),
    new Uint8Array(200_000).fill(7),
    encoder.encode("last"),
  ];
  let length = 0;
  for (const chunk of chunks) length += chunk.byteLength;
  const whole = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    whole.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let pulls = 0;
  const body = new web.ReadableStream<Uint8Array>({
    pull(controller) {
      const chunk = chunks[pulls++];
      if (chunk == null) controller.close();
      else controller.enqueue(chunk);
    },
  });
  const response = await web.fetch(`${server.http}/upload`, {
    method: "POST",
    body,
    duplex: "half",
  } as RequestInit);
  const result = (await response.json()) as {
    bytes: number;
    sha256: string;
    chunked: boolean;
  };
  equal(result.chunked, true);
  equal(result.bytes, length);
  equal(result.sha256, await sha256Hex(web, whole));
});

test("fetch fails a streamed request body that errors or meets a 307", async (web, server) => {
  const broken = new web.ReadableStream<Uint8Array>({
    pull(controller) {
      controller.error(new Error("broken"));
    },
  });
  await rejects(
    web.fetch(`${server.http}/upload`, {
      method: "POST",
      body: broken,
      duplex: "half",
    } as RequestInit),
    "TypeError",
  );
  const replayed = new web.ReadableStream<Uint8Array>({
    pull(controller) {
      controller.enqueue(new Uint8Array([1, 2, 3]));
      controller.close();
    },
  });
  await rejects(
    web.fetch(`${server.http}/redirect?status=307&to=/upload`, {
      method: "POST",
      body: replayed,
      duplex: "half",
    } as RequestInit),
    "TypeError",
  );
  const switched = await web.fetch(
    `${server.http}/redirect?status=303&to=/json`,
    {
      method: "POST",
      body: new web.ReadableStream<Uint8Array>({
        pull(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3]));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit,
  );
  equal(switched.status, 200);
});

hostTest(
  "aborting a fetch cancels its request body stream",
  async (web, server) => {
    let reason: unknown = null;
    const waiting = new web.ReadableStream<Uint8Array>({
      async pull() {
        await new Promise(() => {});
      },
      cancel(cause) {
        reason = cause;
      },
    });
    const controller = new web.AbortController();
    const pending = web.fetch(`${server.http}/upload`, {
      method: "POST",
      body: waiting,
      duplex: "half",
      signal: controller.signal,
    } as RequestInit);
    await delay(50);
    controller.abort();
    await rejects(pending, "AbortError");
    await delay(10);
    ok(reason != null, "aborting cancels the body stream");
  },
);

cases.push(...subtleCases);
for (const hostCase of [
  ...fileReaderCases,
  ...indexedDBCases,
  ...navigatorCases,
]) {
  hostCases.add(hostCase.name);
  cases.push(hostCase);
}

export async function runCases(
  web: Web,
  server: Server,
  shouldRun?: (name: string) => boolean,
): Promise<Array<{ name: string; error: string | null }>> {
  const results: Array<{ name: string; error: string | null }> = [];
  for (const { name, run } of cases) {
    if (shouldRun != null && !shouldRun(name)) continue;
    try {
      await run(web, server);
      results.push({ name, error: null });
    } catch (error) {
      results.push({ name, error: describe(error) });
    }
  }
  return results;
}

function describe(error: unknown): string {
  if (error instanceof Error)
    return `${error.name}: ${error.message}\n${error.stack ?? ""}`.trimEnd();
  if (error === null) return "null was thrown instead of an Error";
  if (typeof error !== "object")
    return `The ${typeof error} ${String(error)} was thrown instead of an Error`;
  const name: unknown = Reflect.get(error, "name");
  const message: unknown = Reflect.get(error, "message");
  const stack: unknown = Reflect.get(error, "stack");
  return [
    `An object was thrown instead of an Error: ${Object.prototype.toString.call(error)}`,
    typeof name === "string" ? `name: ${name}` : null,
    typeof message === "string" ? `message: ${message}` : null,
    typeof stack === "string" ? stack : null,
  ]
    .filter((line) => line != null)
    .join("\n");
}
