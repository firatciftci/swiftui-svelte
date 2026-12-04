import { error, redirect } from "@sveltenative/core/kit";

export function load({ url }: { url: URL }): void {
  const guard = url.searchParams.get("guard");
  if (guard === "redirect") redirect(303, "/login");
  else if (guard === "error") error(401, "Sign in to continue");
  else if (
    url.pathname === "/settings" &&
    Reflect.get(globalThis, "settingsGuard") === true
  )
    redirect(303, "/login");
}
