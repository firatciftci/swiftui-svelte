import type { PageLoadEvent } from "@sveltenative/core/kit";
import { redirect } from "@sveltenative/core/kit";

export function load({ url }: PageLoadEvent): never {
  redirect(302, url.searchParams.get("to") ?? "/");
}
