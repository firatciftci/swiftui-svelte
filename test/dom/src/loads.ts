const runs = new Map<string, number>();

export function run(key: string): number {
  const next = (runs.get(key) ?? 0) + 1;
  runs.set(key, next);
  return next;
}
