import { createContext } from "svelte";

export type RouteStack = {
  readonly tab: number;
  urlAt: (depth: number) => URL | undefined;
};

export const [getRouteStack, setRouteStack, hasRouteStack] =
  createContext<RouteStack>();
