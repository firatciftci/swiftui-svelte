const linkSchemes = new Set(["http:", "https:", "mailto:", "tel:", "sms:"]);
const scriptSchemes = new Set(["javascript:", "vbscript:", "data:"]);

export type SharedItems = {
  links: Array<string>;
  texts: Array<string>;
  files: Array<File>;
};

function parsed(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

function schemeOf(text: string): string | null {
  let start = 0;
  while (start < text.length && (text.codePointAt(start) ?? 0) <= 0x20)
    start += 1;
  const scheme = /^([a-z][\d+.a-z-]*):/i.exec(
    text.slice(start).replaceAll(/[\t\n\r]/g, ""),
  )?.[1];
  return scheme == null ? null : `${scheme.toLowerCase()}:`;
}

function fileOf(blob: Blob): File {
  return blob instanceof File
    ? blob
    : new File([blob], "file", { type: blob.type });
}

export function sharedItems(item: unknown): SharedItems {
  const shared: SharedItems = { links: [], texts: [], files: [] };
  const parts: Array<unknown> = Array.isArray(item) ? item : [item];
  for (const part of parts) {
    if (part instanceof Blob) {
      shared.files.push(fileOf(part));
      continue;
    }
    if (typeof part !== "string" || part.trim() === "") continue;
    const url = parsed(part);
    if (url != null && linkSchemes.has(url.protocol))
      shared.links.push(url.href);
    else if (!scriptSchemes.has(schemeOf(part) ?? "")) shared.texts.push(part);
  }
  return shared;
}

export function shareData(
  { links, texts, files }: SharedItems,
  subject: unknown,
  message: unknown,
  canShareFiles: boolean,
): ShareData {
  const data: ShareData = {};
  if (typeof subject === "string" && subject !== "") data.title = subject;
  const [url, ...rest] = links;
  if (url != null) data.url = url;
  const lines = [
    ...(typeof message === "string" && message !== "" ? [message] : []),
    ...texts,
    ...rest,
  ];
  if (lines.length > 0) data.text = lines.join("\n");
  if (canShareFiles && files.length > 0) data.files = files;
  return data;
}

export function copiedText({ links, texts }: SharedItems): string | null {
  return links[0] ?? (texts.length > 0 ? texts.join("\n") : null);
}

export function isEmpty(data: ShareData): boolean {
  return (
    data.url == null &&
    data.text == null &&
    (data.files == null || data.files.length === 0)
  );
}
