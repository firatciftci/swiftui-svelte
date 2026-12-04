import { error } from "@sveltenative/core/kit";

export function load(): never {
  error(418, "Short and stout.");
}
