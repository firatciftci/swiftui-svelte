import type { FileShim } from "./blob.ts";

export const formEntries: unique symbol = Symbol("formEntries");

export type FormEntrySource = {
  [formEntries]: (submitter: unknown) => Array<[string, string | FileShim]>;
};

export function isFormEntrySource(value: unknown): value is FormEntrySource {
  return (
    typeof value === "object" &&
    value != null &&
    typeof Reflect.get(value, formEntries) === "function"
  );
}
