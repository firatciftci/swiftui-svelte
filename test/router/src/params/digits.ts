import type { ParamMatcher } from "@sveltenative/swiftui/kit";

export const match = ((value: string): value is `${number}` =>
  /^\d+$/.test(value)) satisfies ParamMatcher;
