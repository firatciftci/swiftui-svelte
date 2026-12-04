import { error } from "@sveltejs/kit";
import type { RequestScope } from "../../../kit.svelte.ts";

export async function load({
  parent,
}: {
  parent: () => Promise<{ request: RequestScope }>;
}): Promise<void> {
  const { request } = await parent();
  const { status, error: failure } = request.prepared.target.view;
  if (failure != null) error(status, failure.message);
}
