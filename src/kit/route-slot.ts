import type { Definitions } from "./types.ts";

export const root: Definitions["root"] = { id: "/" };
export const routes: Definitions["routes"] = [];
export const matchers: Definitions["matchers"] = {};
export const hooks: Definitions["hooks"] = {};

const slot = (globalThis.__sveltenativeRoutes ??= {});

slot.update = () => {
  const next = slot.table;
  if (next == null) return;
  for (const key of Object.keys(root)) Reflect.deleteProperty(root, key);
  Object.assign(root, next.root);
  routes.splice(0, routes.length, ...next.routes);
  for (const key of Object.keys(matchers))
    Reflect.deleteProperty(matchers, key);
  Object.assign(matchers, next.matchers);
  for (const key of Object.keys(hooks)) Reflect.deleteProperty(hooks, key);
  Object.assign(hooks, next.hooks);
};
slot.update();
