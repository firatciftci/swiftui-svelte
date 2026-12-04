import { error } from "@sveltenative/core/kit";

export function load(): never {
  error(404, "Nothing here");
}
