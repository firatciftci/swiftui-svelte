import type { ParamMatcher } from "swiftui-svelte/kit";

export const match = ((value: string): value is `${number}` =>
  /^\d+$/.test(value)) satisfies ParamMatcher;
