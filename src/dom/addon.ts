import configs from "virtual:sveltenative/dom-config";

export { emit } from "./events.ts";
export { colorOf, isSet, default as modifiers } from "./modifiers.ts";

export function configOf(element: string): unknown {
  return configs(element);
}
