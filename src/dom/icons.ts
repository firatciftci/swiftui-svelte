import lucide from "@iconify-json/lucide/icons.json";

export type IconData = { body: string; width?: number; height?: number };

type IconSet = { prefix: string; resolve(name: string): IconData | null };

type IconifyJSON = {
  prefix: string;
  icons: Record<string, IconData>;
  aliases?: Record<string, { parent: string; width?: number; height?: number }>;
  width?: number;
  height?: number;
};

function iconifySet(data: IconifyJSON): IconSet {
  const find = (name: string, depth: number): IconData | null => {
    const icon: IconData | undefined = Object.hasOwn(data.icons, name)
      ? data.icons[name]
      : undefined;
    if (icon != null)
      return {
        body: icon.body,
        width: icon.width ?? data.width,
        height: icon.height ?? data.height,
      };
    const alias = Object.hasOwn(data.aliases ?? {}, name)
      ? data.aliases?.[name]
      : undefined;
    if (alias == null || depth > 2) return null;
    const parent = find(alias.parent, depth + 1);
    if (parent == null) return null;
    return {
      body: parent.body,
      width: alias.width ?? parent.width,
      height: alias.height ?? parent.height,
    };
  };
  return { prefix: data.prefix, resolve: (name) => find(name, 0) };
}

const defaultSet = "lucide";

const sets = new Map<string, IconSet>([["lucide", iconifySet(lucide)]]);

export function resolveIcon(name: string): IconData | null {
  const separator = name.indexOf(":");
  const prefix = separator === -1 ? defaultSet : name.slice(0, separator);
  const local = separator === -1 ? name : name.slice(separator + 1);
  return sets.get(prefix)?.resolve(local) ?? null;
}

export function svgOf(data: IconData): Element {
  const width = data.width ?? 24;
  const height = data.height ?? 24;
  const parsed = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="1em" height="1em" fill="currentColor" aria-hidden="true" focusable="false">${data.body}</svg>`,
    "image/svg+xml",
  );
  return parsed.documentElement;
}
