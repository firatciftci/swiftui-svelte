import type { Snippet } from "svelte";
import type { Presentation, PresentOptions } from "./state.svelte.ts";
import { store } from "./state.svelte.ts";

/** Presents a dialog that draws the snippet over a dimmed backdrop, on top of any dialog that's already open. Render one `Presenter` at the root of the app to show it. */
export function present(
  content: Snippet,
  options: PresentOptions = {},
): Presentation {
  return store.present(content, options);
}

/** The dialogs that are open, from the bottom up. */
export const presentations: {
  /** The open dialogs, from the bottom up. */
  readonly stack: ReadonlyArray<Presentation>;
  /** Whether any dialog is open. */
  readonly isPresenting: boolean;
} = {
  get stack() {
    return store.stack;
  },
  get isPresenting() {
    return store.stack.length > 0;
  },
};

export { default as Presenter } from "./Presenter.svelte";
export { getPresentation } from "./state.svelte.ts";
export type { Presentation, PresentOptions } from "./state.svelte.ts";
