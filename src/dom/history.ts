type Owner = {
  depth: () => number;
  pop: (depth: number) => void;
  forward?: (depth: number, url: string) => void | Promise<void>;
  urlAt?: (depth: number) => string | undefined;
};

type Entry = { depths: ReadonlyMap<string, number>; url: string };

type Marker = { session: string; index: number };

const key = "sveltenative";
const owners = new Map<string, Owner>();
const state: {
  log: Array<Entry>;
  current: number;
  session: string;
  ignored: number;
  isStarted: boolean;
  adopted: Set<string>;
  traversals: Set<(url: URL, isKnown: boolean) => void>;
} = {
  log: [],
  current: 0,
  session: "",
  ignored: 0,
  isStarted: false,
  adopted: new Set(),
  traversals: new Set(),
};

export function isShowing(url: string | undefined, href: string): boolean {
  if (url == null) return false;
  return url === href || (!url.includes("#") && href.startsWith(`${url}#`));
}

function isMarker(value: unknown): value is Marker {
  return (
    typeof value === "object" &&
    value != null &&
    "session" in value &&
    typeof value.session === "string" &&
    "index" in value &&
    typeof value.index === "number"
  );
}

function markerOf(value: unknown): Marker | null {
  if (typeof value !== "object" || value == null) return null;
  const marker: unknown = Reflect.get(value, key);
  return isMarker(marker) ? marker : null;
}

function stamped(index: number): Record<string, unknown> {
  const existing: unknown = history.state;
  const base =
    typeof existing === "object" && existing != null ? { ...existing } : {};
  return { ...base, [key]: { session: state.session, index } };
}

function depthIn(entry: Entry | undefined, owner: string): number {
  return entry?.depths.get(owner) ?? 0;
}

function withDepth(entry: Entry, owner: string, depth: number): Entry {
  const depths = new Map(entry.depths);
  if (depth === 0) depths.delete(owner);
  else depths.set(owner, depth);
  return { depths, url: entry.url };
}

function current(): Entry {
  return state.log[state.current] ?? { depths: new Map(), url: location.href };
}

function write(entry: Entry, mode: "push" | "replace"): void {
  if (mode === "push") {
    state.log.splice(state.current + 1, Infinity, entry);
    state.current += 1;
    history.pushState(stamped(state.current), "", entry.url);
  } else {
    state.log[state.current] = entry;
    history.replaceState(stamped(state.current), "", entry.url);
  }
}

function isOnlyDifferentIn(left: Entry, right: Entry, owner: string): boolean {
  const names = new Set([...left.depths.keys(), ...right.depths.keys()]);
  for (const name of names) {
    if (name !== owner && depthIn(left, name) !== depthIn(right, name))
      return false;
  }
  return true;
}

function canRetreat(owner: string, depth: number): boolean {
  const top = current();
  const earlier = state.log
    .slice(0, state.current)
    .map((entry, index) => ({ entry, index }))
    .toReversed();
  for (const { entry, index } of earlier) {
    if (!isOnlyDifferentIn(entry, top, owner)) return false;
    const reached = depthIn(entry, owner);
    if (reached < depth) return false;
    if (reached === depth) {
      state.ignored += 1;
      history.go(index - state.current);
      state.current = index;
      return true;
    }
  }
  return false;
}

function settle(name: string, index: number): void {
  const owner = owners.get(name);
  if (owner == null || state.current !== index) return;
  const live = owner.depth();
  if (live !== depthIn(current(), name))
    write(withDepth(current(), name, live), "replace");
}

function dispatch(target: Entry, index: number): void {
  const names = new Set([...target.depths.keys(), ...owners.keys()]);
  for (const name of names) {
    const owner = owners.get(name);
    if (owner == null) continue;
    const wanted = depthIn(target, name);
    const live = owner.depth();
    if (wanted < live) owner.pop(wanted);
    if (wanted > live && owner.forward != null) {
      void Promise.resolve(owner.forward(wanted, target.url)).then(() => {
        settle(name, index);
      });
    } else settle(name, index);
  }
}

function begin(): void {
  const depths = new Map<string, number>();
  for (const [name, owner] of owners) {
    const depth = owner.depth();
    if (depth > 0) depths.set(name, depth);
  }
  state.session = Math.random().toString(36).slice(2);
  state.log = [{ depths, url: location.href }];
  state.current = 0;
  history.replaceState(stamped(0), "", location.href);
}

function onPopState(event: PopStateEvent): void {
  const marker = markerOf(event.state);
  const isOurs = marker?.session === state.session;
  if (isOurs && state.ignored > 0) {
    state.ignored -= 1;
    state.current = marker.index;
    return;
  }
  const target = isOurs ? state.log[marker.index] : undefined;
  if (!isOurs || target == null) {
    begin();
    traversed(false);
    return;
  }
  state.current = marker.index;
  dispatch(target, marker.index);
  traversed(true);
}

function traversed(isKnown: boolean): void {
  const url = new URL(location.href);
  for (const listener of state.traversals) listener(url, isKnown);
}

function start(): void {
  if (typeof window === "undefined" || state.isStarted) return;
  state.isStarted = true;
  begin();
  addEventListener("popstate", onPopState);
}

export function register(name: string, owner: Owner): () => void {
  start();
  owners.set(name, owner);
  return () => {
    if (owners.get(name) !== owner) return;
    owners.delete(name);
    state.adopted.delete(name);
  };
}

export function reconcile(name: string): void {
  const owner = owners.get(name);
  if (owner == null) return;
  const depth = owner.depth();
  if (!state.adopted.has(name)) {
    state.adopted.add(name);
    if (depth !== depthIn(current(), name))
      write(withDepth(current(), name, depth), "replace");
    return;
  }
  const known = depthIn(current(), name);
  if (depth > known) {
    for (let level = known + 1; level <= depth; level += 1) {
      const next = withDepth(current(), name, level);
      write({ ...next, url: owner.urlAt?.(level) ?? next.url }, "push");
    }
    return;
  }
  if (depth < known && !canRetreat(name, depth))
    write(withDepth(current(), name, depth), "replace");
  const url = owner.urlAt?.(depth);
  if (url != null && !isShowing(url, current().url) && state.ignored === 0)
    write({ ...current(), url }, "replace");
}

export function replaceURL(url: string): void {
  start();
  if (state.ignored === 0 && !isShowing(url, current().url))
    write({ ...current(), url }, "replace");
}

export function onTraverse(
  listener: (url: URL, isKnown: boolean) => void,
): () => void {
  state.traversals.add(listener);
  return () => void state.traversals.delete(listener);
}
