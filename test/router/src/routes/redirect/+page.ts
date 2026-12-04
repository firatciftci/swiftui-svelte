import { redirect } from "@sveltenative/core/kit";

export function load({ url }: { url: URL }): never {
  redirect(302, url.searchParams.get("to") ?? "/");
}
