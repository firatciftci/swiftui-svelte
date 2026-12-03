import type { ReadableStream } from "./streams.ts";
import { bytesOf, encodeUTF8, TextDecoderShim } from "./encoding.ts";
import { DOMExceptionShim } from "./events.ts";
import { byteStream, TextDecoderStreamShim } from "./streams.ts";

export type NativeFileInfo = {
  token: number;
  name: string;
  type: string;
  size: number;
  lastModified: number;
};

export type NativeFileHost = {
  read: (
    token: number,
    start: number,
    end: number,
  ) => Uint8Array<ArrayBuffer> | null;
  retain: (token: number) => void;
  release: (token: number) => void;
  store: (bytes: Uint8Array<ArrayBuffer>, type: string) => number;
  objectURL: (token: number) => string;
  revoke: (url: string) => void;
};

type NativeSource = {
  token: number;
  start: number;
  end: number;
  isWhole: boolean;
};

const wireForm = Symbol.for("sveltenative.wire");

const objectURLs = new Map<string, BlobShim>();

const contents = new WeakMap<BlobShim, Uint8Array<ArrayBuffer>>();

const sources = new WeakMap<BlobShim, NativeSource>();

const stored = new WeakMap<BlobShim, number>();

const fileHost: { current: NativeFileHost | null } = { current: null };

const released = new FinalizationRegistry<number>((token) => {
  fileHost.current?.release(token);
});

export function installFileHost(host: NativeFileHost): void {
  fileHost.current = host;
}

function requireHost(): NativeFileHost {
  const host = fileHost.current;
  if (host == null)
    throw new DOMExceptionShim(
      "This host can't keep files outside JavaScript.",
      "NotSupportedError",
    );
  return host;
}

function hold(blob: BlobShim, token: number): void {
  requireHost().retain(token);
  released.register(blob, token);
}

function attach(blob: BlobShim, source: NativeSource): void {
  contents.delete(blob);
  sources.set(blob, source);
  hold(blob, source.token);
}

function relative(index: number, size: number): number {
  if (Number.isNaN(index)) return 0;
  const floor = Math.floor(index);
  const fraction = index - floor;
  const integer =
    fraction > 0.5 || (fraction === 0.5 && floor % 2 !== 0) ? floor + 1 : floor;
  return integer < 0 ? Math.max(size + integer, 0) : Math.min(integer, size);
}

function readSource(
  source: NativeSource,
  start: number,
  end: number,
): Uint8Array<ArrayBuffer> {
  const bytes = requireHost().read(source.token, start, end);
  if (bytes == null)
    throw new DOMExceptionShim(
      "The file can't be read, because it was removed.",
      "NotReadableError",
    );
  return bytes;
}

export type BlobPart = BlobShim | Blob | ArrayBuffer | ArrayBufferView | string;

function normalizeType(type: unknown): string {
  const text = type === undefined ? "" : String(type);
  return /^[\x20-\x7E]*$/.test(text) ? text.toLowerCase() : "";
}

export function blobBytes(blob: BlobShim): Uint8Array<ArrayBuffer> {
  const bytes = contents.get(blob);
  if (bytes != null) return bytes;
  const source = sources.get(blob);
  if (source == null) throw new TypeError("Illegal invocation");
  return readSource(source, source.start, source.end);
}

function reader(
  blob: BlobShim,
): (from: number, to: number) => Uint8Array<ArrayBuffer> {
  const source = sources.get(blob);
  if (source != null)
    return (from, to) =>
      readSource(source, source.start + from, source.start + to);
  const bytes = blobBytes(blob);
  return (from, to) => bytes.slice(from, to);
}

function blobToken(blob: BlobShim): number {
  const source = sources.get(blob);
  if (source?.isWhole === true) return source.token;
  const known = stored.get(blob);
  if (known != null) return known;
  const token = requireHost().store(blobBytes(blob), blob.type);
  stored.set(blob, token);
  hold(blob, token);
  return token;
}

export function nativeFile(info: NativeFileInfo): FileShim {
  const file = new FileShim([], info.name, {
    type: info.type,
    lastModified: info.lastModified,
  });
  attach(file, { token: info.token, start: 0, end: info.size, isWhole: true });
  return file;
}

export function createObjectURL(blob: unknown): string {
  if (!(blob instanceof BlobShim))
    throw new TypeError("URL.createObjectURL takes a Blob or a File.");
  const url = requireHost().objectURL(blobToken(blob));
  objectURLs.set(url, blob);
  return url;
}

export function revokeObjectURL(url: string): void {
  objectURLs.delete(url);
  fileHost.current?.revoke(url);
}

export function objectURLBlob(url: string): BlobShim | undefined {
  return objectURLs.get(url);
}

export class BlobShim {
  readonly type: string;

  constructor(parts: Iterable<BlobPart> = [], options: BlobPropertyBag = {}) {
    const source: unknown = parts;
    if (
      typeof source !== "object" ||
      source == null ||
      typeof Reflect.get(source, Symbol.iterator) !== "function"
    ) {
      throw new TypeError("The blob parts must be an iterable");
    }
    this.type = normalizeType(options.type);
    const list = [...parts];
    const [first] = list;
    const native =
      list.length === 1 && first instanceof BlobShim
        ? sources.get(first)
        : undefined;
    if (native != null) {
      attach(this, { ...native });
      return;
    }
    const chunks: Array<Uint8Array> = [];
    let length = 0;
    for (const part of list) {
      let chunk: Uint8Array;
      if (part instanceof BlobShim) chunk = blobBytes(part);
      else if (part instanceof ArrayBuffer || ArrayBuffer.isView(part))
        chunk = new Uint8Array(bytesOf(part));
      else if (typeof part === "string") chunk = encodeUTF8(part);
      else chunk = encodeUTF8(String(part));
      chunks.push(chunk);
      length += chunk.length;
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    contents.set(this, bytes);
  }

  get size(): number {
    const source = sources.get(this);
    return source == null ? blobBytes(this).length : source.end - source.start;
  }

  slice(start?: number, end?: number, contentType?: string): BlobShim {
    const blob = new BlobShim([], { type: contentType });
    const source = sources.get(this);
    const size = this.size;
    const from = relative(start ?? 0, size);
    const to = Math.max(from, relative(end ?? size, size));
    if (source == null) {
      contents.set(blob, blobBytes(this).slice(from, to));
      return blob;
    }
    attach(blob, {
      token: source.token,
      start: source.start + from,
      end: source.start + to,
      isWhole: source.isWhole && from === 0 && to === size,
    });
    return blob;
  }

  async text(): Promise<string> {
    return new TextDecoderShim().decode(blobBytes(this));
  }

  async arrayBuffer(): Promise<ArrayBuffer> {
    return new Uint8Array(blobBytes(this)).buffer;
  }

  async bytes(): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(blobBytes(this));
  }

  stream(): ReadableStream<Uint8Array<ArrayBuffer>> {
    const read = reader(this);
    const size = this.size;
    let offset = 0;
    return byteStream((controller) => {
      if (offset >= size) {
        controller.close();
        return;
      }
      const end = Math.min(offset + 65_536, size);
      controller.enqueue(read(offset, end));
      offset = end;
    });
  }

  textStream(): ReadableStream<string> {
    return this.stream().pipeThrough(new TextDecoderStreamShim());
  }

  [wireForm](): { $blob: number; type: string; name?: string } {
    return { $blob: blobToken(this), type: this.type };
  }

  get [Symbol.toStringTag](): string {
    return "Blob";
  }
}

export class FileShim extends BlobShim {
  readonly name: string;
  readonly lastModified: number;
  readonly webkitRelativePath = "";

  constructor(
    parts: Iterable<BlobPart>,
    name: string,
    options: FilePropertyBag = {},
  ) {
    super(parts, options);
    this.name = name;
    this.lastModified = options.lastModified ?? Date.now();
  }

  override [wireForm](): { $blob: number; type: string; name?: string } {
    return { ...super[wireForm](), name: this.name };
  }

  get [Symbol.toStringTag](): string {
    return "File";
  }
}

export class FileListShim {
  readonly [index: number]: FileShim;
  readonly #files: Array<FileShim>;

  constructor(files: Iterable<FileShim> = []) {
    this.#files = [...files];
    for (const [index, file] of this.#files.entries())
      Object.defineProperty(this, index, { value: file, enumerable: true });
  }

  get length(): number {
    return this.#files.length;
  }

  item(index: number): FileShim | null {
    return this.#files[index] ?? null;
  }

  *[Symbol.iterator](): IterableIterator<FileShim> {
    yield* this.#files;
  }

  [wireForm](): Array<FileShim> {
    return [...this.#files];
  }

  get [Symbol.toStringTag](): string {
    return "FileList";
  }
}
