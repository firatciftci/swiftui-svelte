import images from "virtual:sveltenative/dom-images";
import { assetScheme, shownSource } from "./image-source.ts";
import { dev } from "./kit-environment.ts";

type Files = ReadonlyArray<readonly [string, number]>;

function textOf(value: unknown): string | null | undefined {
  return value == null ? value : String(value);
}

function filesOf(value: unknown): Files | undefined {
  const text = textOf(value);
  return text == null ? undefined : images.get(text);
}

function isMissing(value: unknown): boolean {
  const text = textOf(value);
  return text?.startsWith(assetScheme) === true && !images.has(text);
}

function url(value: unknown): string | null | undefined {
  const files = filesOf(value);
  if (files != null) return files[0]?.[0];
  return isMissing(value) ? undefined : textOf(value);
}

function src(value: unknown): string | null | undefined {
  const files = filesOf(value);
  if (files == null) return url(value);
  return files.find(([, density]) => density === 1)?.[0];
}

function srcset(value: unknown): string | undefined {
  const files = filesOf(value);
  if (files == null || files.every(([, density]) => density === 1))
    return undefined;
  return files
    .map(([file, density]) => `${file} ${String(density)}x`)
    .join(", ");
}

function missing(value: unknown): true | undefined {
  if (!isMissing(value)) return undefined;
  if (dev)
    console.error(
      `img: ${shownSource(String(value))} isn't an image set in the asset catalog, so it draws nothing.`,
    );
  return true;
}

function asset(value: unknown): string | undefined {
  const text = textOf(value);
  return text?.startsWith(assetScheme) === true ? text : undefined;
}

export default { url, src, srcset, missing, asset };
