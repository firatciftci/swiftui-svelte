export const assetScheme = "asset:";

export function shownSource(source: string): string {
  return JSON.stringify(
    source.length > 80 ? `${source.slice(0, 80)}…` : source,
  );
}
