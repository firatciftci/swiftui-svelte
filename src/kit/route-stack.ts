import { createContext } from "svelte";

export type RouteStack = {
  readonly depth: number;
  urlAt: (depth: number) => URL | undefined;
};

export const [getRouteStack, setRouteStack, hasRouteStack] =
  createContext<RouteStack>();
