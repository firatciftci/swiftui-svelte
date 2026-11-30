import type { Pathname, RouteId, RouteParams } from "$app/types";
import { resolve } from "@sveltenative/swiftui/kit/paths";

export const paths: Array<string> = [
  resolve("/items/[id]", { id: "2" }),
  resolve("/digits/[id=digits]", { id: "12" }),
  resolve("/files/[...path]", { path: "a/b" }),
  resolve("/about"),
  resolve("/about?tab=2"),
  resolve("/items/[id]#top", { id: "2" }),
  resolve("/optional/[[page]]"),
  resolve("/optional/[[page]]", { page: "3" }),
  // @ts-expect-error a route without params takes no params
  resolve("/about", {}),
  // @ts-expect-error the route doesn't exist
  resolve("/itmes/[id]", { id: "2" }),
  // @ts-expect-error the route needs an id
  resolve("/items/[id]"),
  // @ts-expect-error a digits matcher only takes digits
  resolve("/digits/[id=digits]", { id: "twelve" }),
  // @ts-expect-error resolve takes a route ID, not a path
  resolve("/items/7"),
];

export const route: RouteId = "/fetched";
export const params: RouteParams<"/items/[id]"> = { id: "3" };
export const pathnames: Array<Pathname> = ["/", "/files", "/files/a/b"];
// @ts-expect-error no route has this path
export const missing: Pathname = "/missing";
