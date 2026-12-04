import { parse } from "devalue";
import { currentRouter, showError } from "./client.svelte.ts";
import { goto, invalidateAll } from "./navigation.ts";

type ActionData = Record<string, unknown> | undefined;

export type ActionResult<
  Success extends ActionData = ActionData,
  Failure extends ActionData = ActionData,
> =
  | { type: "success"; status: number; data?: Success }
  | { type: "failure"; status: number; data?: Failure }
  | { type: "redirect"; status: number; location: string }
  | { type: "error"; status?: number; error: unknown };

export function deserialize<
  Success extends ActionData = ActionData,
  Failure extends ActionData = ActionData,
>(result: string): ActionResult<Success, Failure> {
  const parsed: unknown = JSON.parse(result);
  if (
    typeof parsed === "object" &&
    parsed != null &&
    "data" in parsed &&
    typeof parsed.data === "string"
  ) {
    parsed.data = parse(parsed.data);
  }
  return parsed as ActionResult<Success, Failure>;
}

export async function applyAction<
  Success extends ActionData = ActionData,
  Failure extends ActionData = ActionData,
>(result: ActionResult<Success, Failure>): Promise<void> {
  if (result.type === "redirect") {
    await goto(result.location);
    await invalidateAll();
    return;
  }
  if (result.type === "error") {
    showError(result.status ?? 500, messageOf(result.error));
    return;
  }
  const top = currentRouter().top;
  if (top == null) return;
  top.form = result.data ?? null;
  top.view = { ...top.view, status: result.status };
}

function messageOf(error: unknown): string {
  if (
    typeof error === "object" &&
    error != null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Internal Error";
}

export const enhance: {
  readonly "enhance isn't available, because a Svelte Native app has no <form> element. Validate the fields with superForm from sveltekit-superforms, and send the data with fetch."?: never;
} = {};
