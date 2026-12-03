function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function routePath(url: URL): string {
  const isWeb = url.protocol === "http:" || url.protocol === "https:";
  return isWeb || url.host === ""
    ? url.pathname
    : `/${url.host}${url.pathname}`;
}

function segments(url: URL): Array<string> {
  const path = url.pathname.split("/").filter((segment) => segment !== "");
  const isWeb = url.protocol === "http:" || url.protocol === "https:";
  return (isWeb || url.host === "" ? path : [url.host, ...path]).map(
    (segment) => decode(segment),
  );
}

export function matchURL(
  pattern: string,
  url: URL | string,
): Record<string, string> | null {
  const target =
    typeof url === "string" ? (URL.canParse(url) ? new URL(url) : null) : url;
  if (target == null) return null;
  const actual = segments(target);
  const expected = pattern.split("/").filter((segment) => segment !== "");
  const params: Record<string, string> = {};
  for (const [index, segment] of expected.entries()) {
    if (segment === "*") {
      params["*"] = actual.slice(index).join("/");
      return params;
    }
    const value = actual[index];
    if (value == null) return null;
    if (segment.startsWith(":")) params[segment.slice(1)] = value;
    else if (segment !== value) return null;
  }
  return actual.length === expected.length ? params : null;
}
