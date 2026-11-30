import type { Params } from "./match.ts";

declare global {
  interface SwiftUISvelteRoutes {}
}

type Source = SwiftUISvelteRoutes[keyof SwiftUISvelteRoutes];

type IsGenerated = [keyof SwiftUISvelteRoutes] extends [never] ? false : true;

type Intersection<U> = (
  U extends unknown ? (value: U) => void : never
) extends (value: infer I) => void
  ? I
  : never;

type ParamsOf<S> = S extends { params: infer P } ? P : never;

type PathnamesOf<S> = S extends { pathname: infer N } ? N : never;

type ParamsMap = IsGenerated extends true
  ? Intersection<ParamsOf<Source>>
  : Record<string, Params>;

export type RouteId = Extract<keyof ParamsMap, string>;

export type RouteParams<T extends RouteId> = ParamsMap[T];

export type Pathname = IsGenerated extends true ? PathnamesOf<Source> : string;

type WithSearchOrHash<T extends string> =
  | T
  | `${T}?${string}`
  | `${T}#${string}`;

type WithoutSearchOrHash<T extends string> = T extends `${infer U}?${string}`
  ? U
  : T extends `${infer U}#${string}`
    ? U
    : T;

export type Resolvable = WithSearchOrHash<RouteId>;

type ParamsArgs<P> = [keyof P] extends [never]
  ? []
  : Record<never, never> extends P
    ? [params?: P]
    : [params: P];

export type ResolveArgs<T extends Resolvable> = [
  route: T,
  ...params: ParamsArgs<RouteParams<Extract<WithoutSearchOrHash<T>, RouteId>>>,
];
