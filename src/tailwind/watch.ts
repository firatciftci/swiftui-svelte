import type { FSWatcher } from "vite";
import path from "node:path";

const watchedBy = new WeakMap<FSWatcher, Set<string>>();

export function watchOutside(
  watcher: FSWatcher,
  root: string,
  files: Iterable<string>,
): void {
  const watched = watchedBy.get(watcher) ?? new Set<string>();
  watchedBy.set(watcher, watched);
  const fresh = new Array<string>();
  for (const file of files) {
    const relative = path.relative(root, file);
    const isOutside =
      relative === ".." ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative);
    if (!isOutside || watched.has(file)) continue;
    watched.add(file);
    fresh.push(file);
  }
  if (fresh.length > 0) watcher.add(fresh);
}
