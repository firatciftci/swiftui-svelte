import { DOMExceptionShim } from "./events.ts";
import { platformObject } from "./platform.ts";

export function bytesOf(
  input: AllowSharedBufferSource | undefined,
): Uint8Array {
  if (input == null) return new Uint8Array();
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  return new Uint8Array(input);
}

type NativeEncoding = {
  open: (
    label: string,
    isFatal: boolean,
  ) => {
    encoding: string;
    decode: (bytes: Uint8Array, isStream: boolean) => string | null;
  } | null;
  encodeUTF8: (text: string) => Uint8Array<ArrayBuffer>;
  atob: (data: string) => string | null;
  btoa: (data: string) => string | null;
};

function missing(): never {
  throw new Error("The host doesn't provide text encoding.");
}

const native: NativeEncoding = {
  open: missing,
  encodeUTF8: missing,
  atob: missing,
  btoa: missing,
};

export function useNativeEncoding(host: NativeEncoding): void {
  Object.assign(native, host);
}

export function encodeUTF8(text: string): Uint8Array<ArrayBuffer> {
  return native.encodeUTF8(text);
}

export function utf8Length(text: string): number {
  let length = 0;
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    if (unit < 0x80) length += 1;
    else if (unit < 0x8_00) length += 2;
    else if (
      unit >= 0xd8_00 &&
      unit < 0xdc_00 &&
      (text.charCodeAt(index + 1) & 0xfc_00) === 0xdc_00
    ) {
      length += 4;
      index += 1;
    } else length += 3;
  }
  return length;
}

function writeUTF8(
  text: string,
  bytes: Uint8Array,
): { read: number; written: number } {
  let read = 0;
  let written = 0;
  const length = text.length;
  while (read < length) {
    let code = text.charCodeAt(read);
    let units = 1;
    if (code >= 0xd8_00 && code <= 0xdf_ff) {
      const next = text.charCodeAt(read + 1);
      if (code <= 0xdb_ff && next >= 0xdc_00 && next <= 0xdf_ff) {
        code = 0x1_00_00 + ((code - 0xd8_00) << 10) + (next - 0xdc_00);
        units = 2;
      } else {
        code = 0xff_fd;
      }
    }
    const size = code < 0x80 ? 1 : code < 0x8_00 ? 2 : code < 0x1_00_00 ? 3 : 4;
    if (written + size > bytes.length) break;
    switch (size) {
      case 1: {
        bytes[written++] = code;

        break;
      }
      case 2: {
        bytes[written++] = 0xc0 | (code >> 6);
        bytes[written++] = 0x80 | (code & 0x3f);

        break;
      }
      case 3: {
        bytes[written++] = 0xe0 | (code >> 12);
        bytes[written++] = 0x80 | ((code >> 6) & 0x3f);
        bytes[written++] = 0x80 | (code & 0x3f);

        break;
      }
      default: {
        bytes[written++] = 0xf0 | (code >> 18);
        bytes[written++] = 0x80 | ((code >> 12) & 0x3f);
        bytes[written++] = 0x80 | ((code >> 6) & 0x3f);
        bytes[written++] = 0x80 | (code & 0x3f);
      }
    }
    read += units;
  }
  return { read, written };
}

export class TextEncoderShim {
  static {
    platformObject(this.prototype);
  }

  readonly encoding = "utf-8";

  encode(input = ""): Uint8Array<ArrayBuffer> {
    return encodeUTF8(input);
  }

  encodeInto(
    source: string,
    destination: Uint8Array,
  ): TextEncoderEncodeIntoResult {
    return writeUTF8(source, destination);
  }
}

export class TextDecoderShim {
  static {
    platformObject(this.prototype);
  }

  #started = false;
  readonly #decoder: NonNullable<ReturnType<NativeEncoding["open"]>>;
  readonly encoding: string;
  readonly fatal: boolean;
  readonly ignoreBOM: boolean;

  constructor(label: unknown = "utf-8", options: TextDecoderOptions = {}) {
    this.fatal = Boolean(options.fatal);
    this.ignoreBOM = Boolean(options.ignoreBOM);
    const name = String(label)
      .replaceAll(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, "")
      .replaceAll(/[A-Z]+/g, (letters) => letters.toLowerCase());
    const decoder = native.open(name, this.fatal);
    if (decoder == null)
      throw new RangeError(`The "${name}" encoding is not supported`);
    this.#decoder = decoder;
    this.encoding = decoder.encoding;
  }

  decode(
    input?: AllowSharedBufferSource,
    options: TextDecodeOptions = {},
  ): string {
    const isStream = Boolean(options.stream);
    let text = this.#decoder.decode(bytesOf(input), isStream);
    if (text == null)
      throw new TypeError(
        `The encoded data was not valid for encoding ${this.encoding}`,
      );
    if (!this.#started && text.length > 0) {
      this.#started = true;
      if (
        !this.ignoreBOM &&
        this.encoding.startsWith("utf-") &&
        text.charCodeAt(0) === 0xfe_ff
      ) {
        text = text.slice(1);
      }
    }
    if (!isStream) this.#started = false;
    return text;
  }
}

export function btoaShim(data: unknown): string {
  const encoded = native.btoa(String(data));
  if (encoded == null)
    throw new DOMExceptionShim("Invalid character", "InvalidCharacterError");
  return encoded;
}

export function latin1(bytes: Uint8Array): string {
  let text = "";
  for (let index = 0; index < bytes.length; index += 8192) {
    text += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }
  return text;
}

export function atobShim(data: unknown): string {
  const decoded = native.atob(String(data));
  if (decoded == null)
    throw new DOMExceptionShim(
      "The string to be decoded is not correctly encoded.",
      "InvalidCharacterError",
    );
  return decoded;
}
