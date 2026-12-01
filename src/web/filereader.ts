import { BlobShim } from "./blob.ts";
import { btoaShim, latin1, TextDecoderShim } from "./encoding.ts";
import { DOMExceptionShim, EventShim, EventTargetShim } from "./events.ts";
import { platformObject } from "./platform.ts";

export class ProgressEventShim extends EventShim {
  static {
    platformObject(this.prototype);
  }

  readonly lengthComputable: boolean;
  readonly loaded: number;
  readonly total: number;

  constructor(type: string, init: ProgressEventInit = {}) {
    super(type, init);
    this.lengthComputable = Boolean(init.lengthComputable);
    this.loaded = init.loaded ?? 0;
    this.total = init.total ?? 0;
  }
}

type Format =
  | { kind: "arrayBuffer" }
  | { kind: "binaryString" }
  | { kind: "dataURL" }
  | { kind: "text"; encoding: string | undefined };

type Handler = ((event: ProgressEventShim) => unknown) | null;

const boms: Array<[Array<number>, string]> = [
  [[0xef, 0xbb, 0xbf], "utf-8"],
  [[0xfe, 0xff], "utf-16be"],
  [[0xff, 0xfe], "utf-16le"],
];

function isEncoding(label: string): boolean {
  try {
    void new TextDecoderShim(label);
    return true;
  } catch {
    return false;
  }
}

function charset(type: string): string | undefined {
  for (const parameter of type.split(";").slice(1)) {
    const equals = parameter.indexOf("=");
    if (parameter.slice(0, equals).trim().toLowerCase() === "charset")
      return parameter
        .slice(equals + 1)
        .trim()
        .replaceAll('"', "");
  }
  return undefined;
}

function decode(bytes: Uint8Array, type: string, label?: string): string {
  const sniffed = boms.find(([mark]) =>
    mark.every((byte, index) => bytes[index] === byte),
  );
  const fallback = [label, charset(type)].find(
    (candidate) => candidate != null && isEncoding(candidate),
  );
  const encoding = sniffed?.[1] ?? fallback ?? "utf-8";
  return new TextDecoderShim(encoding).decode(bytes);
}

function format(
  bytes: Uint8Array<ArrayBuffer>,
  type: string,
  as: Format,
): unknown {
  switch (as.kind) {
    case "arrayBuffer": {
      return bytes.buffer;
    }
    case "binaryString": {
      return latin1(bytes);
    }
    case "dataURL": {
      return `data:${type === "" ? "application/octet-stream" : type};base64,${btoaShim(latin1(bytes))}`;
    }
    case "text": {
      return decode(bytes, type, as.encoding);
    }
  }
}

export class FileReaderShim extends EventTargetShim {
  static readonly EMPTY = 0;
  static readonly LOADING = 1;
  static readonly DONE = 2;

  static {
    platformObject(this.prototype);
  }

  #generation = 0;
  readonly EMPTY = 0;
  readonly LOADING = 1;
  readonly DONE = 2;
  readyState = 0;
  result: unknown = null;
  error: DOMExceptionShim | null = null;
  onloadstart: Handler = null;
  onprogress: Handler = null;
  onload: Handler = null;
  onabort: Handler = null;
  onerror: Handler = null;
  onloadend: Handler = null;

  #fire(type: string, loaded = 0, total = 0): void {
    this.dispatchEvent(
      new ProgressEventShim(type, {
        lengthComputable: total > 0,
        loaded,
        total,
      }),
    );
  }

  #read(blob: unknown, as: Format): void {
    if (!(blob instanceof BlobShim))
      throw new TypeError("FileReader can only read a Blob or a File.");
    if (this.readyState === FileReaderShim.LOADING)
      throw new DOMExceptionShim(
        "The FileReader is already reading.",
        "InvalidStateError",
      );
    this.readyState = FileReaderShim.LOADING;
    this.result = null;
    this.error = null;
    const generation = ++this.#generation;
    const isCurrent = (): boolean => generation === this.#generation;
    const isCurrentAfterTask = async (): Promise<boolean> => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      return isCurrent();
    };
    const finish = async (type: string, loaded = 0): Promise<void> => {
      this.readyState = FileReaderShim.DONE;
      this.#fire(type, loaded, blob.size);
      if (
        this.readyState !== FileReaderShim.LOADING &&
        (await isCurrentAfterTask())
      )
        this.#fire("loadend", loaded, blob.size);
    };
    void (async () => {
      if (!(await isCurrentAfterTask())) return;
      this.#fire("loadstart", 0, blob.size);
      let bytes: Uint8Array<ArrayBuffer>;
      try {
        bytes = new Uint8Array(await blob.arrayBuffer());
      } catch {
        if (!(await isCurrentAfterTask())) return;
        this.error = new DOMExceptionShim(
          "The file couldn't be read.",
          "NotReadableError",
        );
        await finish("error");
        return;
      }
      if (bytes.length > 0) {
        if (!(await isCurrentAfterTask())) return;
        this.#fire("progress", bytes.length, blob.size);
      }
      if (!(await isCurrentAfterTask())) return;
      this.result = format(bytes, blob.type, as);
      await finish("load", bytes.length);
    })();
  }

  readAsArrayBuffer(blob: Blob): void {
    this.#read(blob, { kind: "arrayBuffer" });
  }

  readAsBinaryString(blob: Blob): void {
    this.#read(blob, { kind: "binaryString" });
  }

  readAsDataURL(blob: Blob): void {
    this.#read(blob, { kind: "dataURL" });
  }

  readAsText(blob: Blob, encoding?: string): void {
    this.#read(blob, { kind: "text", encoding });
  }

  abort(): void {
    if (this.readyState !== FileReaderShim.LOADING) {
      this.result = null;
      return;
    }
    this.#generation++;
    this.readyState = FileReaderShim.DONE;
    this.result = null;
    this.#fire("abort");
    if (this.readyState !== FileReaderShim.LOADING) this.#fire("loadend");
  }
}
