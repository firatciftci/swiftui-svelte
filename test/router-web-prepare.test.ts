import { expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubGlobal("document", { documentElement: new EventTarget() });
});

vi.mock("virtual:sveltenative/routes", async () => {
  const { parseSegments } = await import("../src/kit/match.ts");
  const { redirect } = await import("../src/kit/errors.ts");
  const route = (id: string): Record<string, unknown> => ({
    id,
    segments: parseSegments(id),
    levels: [],
    page: { component: () => {}, presentation: "page" },
  });
  return {
    root: {
      id: "/",
      load: ({ url }: { url: URL }) => {
        if (url.pathname === "/") redirect(303, "/login");
        return {};
      },
    },
    routes: [route("/"), route("/login"), route("/files/[...path]")],
    matchers: {},
    hooks: {},
  };
});

const { prepare } = await import("../src/dom/kit.svelte.ts");

it("leaves out a parent screen that the root load guards", async () => {
  const prepared = await prepare(new URL("http://localhost/login"), fetch);
  if (!("parents" in prepared)) throw new TypeError("Unexpected redirect");
  expect(prepared.parents.size).toBe(0);
});

it("keeps the parent screens that the root load lets through", async () => {
  const prepared = await prepare(new URL("http://localhost/files/a/b"), fetch);
  if (!("parents" in prepared)) throw new TypeError("Unexpected redirect");
  expect(
    ["/", "/files", "/files/a"].map((path) => prepared.parents.has(path)),
  ).toEqual([false, true, true]);
});
