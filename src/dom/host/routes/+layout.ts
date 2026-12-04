import "../../storage.ts";
import { redirect } from "@sveltejs/kit";
import type { RequestScope } from "../../kit.svelte.ts";
import { currentRouter, Router } from "../../../kit/client.svelte.ts";
import { Redirect } from "../../../kit/errors.ts";
import { prepare } from "../../kit.svelte.ts";
import Scope from "../Scope.svelte";

async function settle(request: RequestScope): Promise<void> {
  const [{ render }] = await Promise.all([
    import("svelte/server"),
    import("virtual:sveltenative/entry"),
  ]);
  await render(Scope, { props: { request } });
}

export async function load({
  url,
  fetch,
}: {
  url: URL;
  fetch: typeof globalThis.fetch;
}): Promise<{ request: RequestScope }> {
  const prepared = await prepare(url, fetch);
  if (prepared instanceof Redirect)
    redirect(prepared.status, prepared.location);
  const request = {
    router: import.meta.env.SSR ? new Router() : currentRouter(),
    prepared,
  };
  if (import.meta.env.SSR) await settle(request);
  return { request };
}
