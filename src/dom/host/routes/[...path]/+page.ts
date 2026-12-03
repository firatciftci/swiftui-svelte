import type { Component } from "svelte";
import { redirect } from "@sveltejs/kit";
import type { Prepared } from "../../../kit.svelte.ts";
import { Redirect } from "../../../../kit/errors.ts";
import { adopt, prepare } from "../../../kit.svelte.ts";

async function settle(prepared: Prepared): Promise<void> {
  const [{ render }, { appComponent }] = await Promise.all([
    import("svelte/server"),
    import("../../../renderer.ts"),
    import("virtual:sveltenative/entry"),
  ]);
  const App = appComponent() as Component | undefined;
  if (App == null) return;
  adopt(prepared);
  await render(App);
}

export async function load({
  url,
  fetch,
}: {
  url: URL;
  fetch: typeof globalThis.fetch;
}): Promise<{ prepared: Prepared }> {
  const prepared = await prepare(url, fetch);
  if (prepared instanceof Redirect) redirect(307, prepared.location);
  if (import.meta.env.SSR) await settle(prepared);
  return { prepared };
}
