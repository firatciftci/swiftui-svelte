import { redirect } from "@sveltenative/core/kit";

export function load(): never {
  redirect(302, "/");
}
