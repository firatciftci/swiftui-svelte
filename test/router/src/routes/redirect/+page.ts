import { redirect } from "@sveltenative/swiftui/kit";

export function load(): never {
  redirect(302, "/");
}
