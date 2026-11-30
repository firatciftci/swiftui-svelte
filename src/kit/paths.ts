import type { Params } from "./match.ts";
import type { Resolvable, ResolveArgs } from "./routes.ts";

export const base = "";
export const assets = "";

const PARAMETER = /\[{1,2}(?:\.{3})?(\w+)(?:=\w+)?\]{1,2}/g;

export function resolve<T extends Resolvable>(...args: ResolveArgs<T>): string;
export function resolve(route: string, params: Params = {}): string {
  const path = route
    .split("/")
    .map((segment) =>
      segment.replaceAll(
        PARAMETER,
        (_match, name: string) => params[name] ?? "",
      ),
    )
    .filter((segment, index) => index === 0 || segment !== "")
    .join("/");
  return base + (path === "" ? "/" : path);
}

export function asset(file: string): string {
  return assets + file;
}
