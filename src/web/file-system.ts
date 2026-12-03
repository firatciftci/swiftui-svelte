import type { BlobPart } from "./blob.ts";
import { blobBytes, BlobShim, FileShim } from "./blob.ts";
import { DOMExceptionShim } from "./events.ts";
import { platformObject } from "./platform.ts";
import { WritableStream } from "./streams.ts";

type Saved = { token: number; name: string };

export type FileSystemHost = {
  showSaveFilePicker: (options: {
    suggestedName?: string;
    extensions: Array<string>;
  }) => Promise<Saved>;
  write: (token: number, bytes: Uint8Array) => Promise<void>;
  read: (token: number) => Promise<Uint8Array>;
};

type SaveFilePickerOptions = {
  suggestedName?: string;
  types?: Array<{
    description?: string;
    accept?: Record<string, string | Array<string>>;
  }>;
};

type WriteCommand =
  | { type: "write"; data: BlobPart; position?: number | null }
  | { type: "seek"; position: number }
  | { type: "truncate"; size: number };

type Contents = { bytes: Uint8Array<ArrayBuffer>; position: number };

const names: Readonly<Record<string, string>> = {
  aborted: "AbortError",
  invalidHandle: "NotFoundError",
  unavailable: "NotSupportedError",
};

async function hosted<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    const name =
      error instanceof Error ? names[String(Reflect.get(error, "code"))] : null;
    if (name == null) throw error;
    throw new DOMExceptionShim(
      name === "AbortError" ? "The user aborted a request." : String(error),
      name,
    );
  }
}

function isCommand(chunk: unknown): chunk is WriteCommand {
  return (
    typeof chunk === "object" &&
    chunk != null &&
    !ArrayBuffer.isView(chunk) &&
    !(chunk instanceof ArrayBuffer) &&
    !(chunk instanceof BlobShim) &&
    "type" in chunk
  );
}

function resized(
  bytes: Uint8Array<ArrayBuffer>,
  size: number,
): Uint8Array<ArrayBuffer> {
  const next = new Uint8Array(size);
  next.set(bytes.subarray(0, Math.min(size, bytes.length)));
  return next;
}

function writeAt(contents: Contents, data: BlobPart, position: number): void {
  const chunk = blobBytes(new BlobShim([data]));
  const end = position + chunk.length;
  if (end > contents.bytes.length)
    contents.bytes = resized(contents.bytes, end);
  contents.bytes.set(chunk, position);
  contents.position = end;
}

function apply(contents: Contents, chunk: unknown): void {
  if (!isCommand(chunk)) {
    writeAt(contents, chunk as BlobPart, contents.position);
    return;
  }
  switch (chunk.type) {
    case "write": {
      writeAt(contents, chunk.data, chunk.position ?? contents.position);
      return;
    }
    case "seek": {
      contents.position = chunk.position;
      return;
    }
    case "truncate": {
      contents.bytes = resized(contents.bytes, chunk.size);
      contents.position = Math.min(contents.position, chunk.size);
      return;
    }
    default: {
      throw new TypeError(
        "The write command's type isn't write, seek, or truncate",
      );
    }
  }
}

export class FileSystemWritableFileStreamShim extends WritableStream<unknown> {
  constructor(
    initial: Uint8Array<ArrayBuffer>,
    commit: (bytes: Uint8Array<ArrayBuffer>) => Promise<void>,
  ) {
    const contents: Contents = { bytes: initial, position: 0 };
    super({
      write: (chunk) => {
        apply(contents, chunk);
      },
      close: async () => commit(contents.bytes),
    });
  }

  async write(data: unknown): Promise<void> {
    const writer = this.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
  }

  async seek(position: number): Promise<void> {
    await this.write({ type: "seek", position });
  }

  async truncate(size: number): Promise<void> {
    await this.write({ type: "truncate", size });
  }
}

export class FileSystemFileHandleShim {
  readonly #token: number;
  readonly #host: FileSystemHost;
  readonly kind = "file";
  readonly name: string;

  constructor(saved: Saved, host: FileSystemHost) {
    this.name = saved.name;
    this.#token = saved.token;
    this.#host = host;
  }

  async getFile(): Promise<FileShim> {
    const bytes = await hosted(this.#host.read(this.#token));
    return new FileShim([bytes], this.name);
  }

  async createWritable(
    options: { keepExistingData?: boolean } = {},
  ): Promise<FileSystemWritableFileStreamShim> {
    const initial =
      options.keepExistingData === true
        ? new Uint8Array(await hosted(this.#host.read(this.#token)))
        : new Uint8Array();
    return new FileSystemWritableFileStreamShim(initial, async (bytes) =>
      hosted(this.#host.write(this.#token, bytes)),
    );
  }

  async isSameEntry(other: unknown): Promise<boolean> {
    return (
      other instanceof FileSystemFileHandleShim && other.#token === this.#token
    );
  }

  async queryPermission(): Promise<"granted"> {
    return "granted";
  }

  async requestPermission(): Promise<"granted"> {
    return "granted";
  }

  get [Symbol.toStringTag](): string {
    return "FileSystemFileHandle";
  }
}

platformObject(FileSystemFileHandleShim.prototype);

export function createSaveFilePicker(
  host: FileSystemHost,
): (options?: SaveFilePickerOptions) => Promise<FileSystemFileHandleShim> {
  return async (options = {}) => {
    const extensions = (options.types ?? []).flatMap((type) =>
      Object.values(type.accept ?? {}).flat(),
    );
    const saved = await hosted(
      host.showSaveFilePicker({
        suggestedName: options.suggestedName,
        extensions,
      }),
    );
    return new FileSystemFileHandleShim(saved, host);
  };
}
