import type { ParamMatcher } from "@sveltenative/core/kit";

export const match = ((value: string): value is `${number}` =>
  /^\d+$/.test(value)) satisfies ParamMatcher;
