import type { Snippet } from "svelte";
import { createContext } from "svelte";

declare const __SWIFTUI_SVELTE_DEV__: boolean | undefined;

const isDevelopment =
  typeof __SWIFTUI_SVELTE_DEV__ !== "undefined" && __SWIFTUI_SVELTE_DEV__;

export type PresentOptions = {
  /** Whether tapping the backdrop or the VoiceOver escape gesture closes the dialog. Defaults to `true`. */
  dismissible?: boolean;
  /** Runs once the dialog has finished animating away. */
  onclose?: () => void;
};

export type Presentation = {
  /** A number that identifies the dialog. */
  readonly id: number;
  /** Whether tapping the backdrop or the VoiceOver escape gesture closes the dialog. You can change it while the dialog is open. */
  dismissible: boolean;
  /** Whether the dialog is still open. It turns false as soon as the dialog starts to close. */
  readonly isOpen: boolean;
  /** Closes the dialog and every dialog above it. */
  close: () => void;
};

export class Entry implements Presentation {
  readonly #closing: (entry: Entry) => void;
  #done: (() => void) | undefined;
  readonly id: number;
  readonly content: Snippet;
  dismissible: boolean = $state(true);
  isOpen: boolean = $state(true);

  close = (): void => {
    this.#closing(this);
  };

  constructor(
    id: number,
    content: Snippet,
    options: PresentOptions,
    closing: (entry: Entry) => void,
  ) {
    this.id = id;
    this.content = content;
    this.dismissible = options.dismissible ?? true;
    this.#done = options.onclose;
    this.#closing = closing;
  }

  end(): void {
    const done = this.#done;
    this.#done = undefined;
    done?.();
  }
}

class PresentationStore {
  #next = 0;
  #hosts = 0;
  stack: Array<Entry> = $state([]);
  leaving: Array<Entry> = $state([]);

  present(content: Snippet, options: PresentOptions): Entry {
    this.#next += 1;
    const entry = new Entry(this.#next, content, options, (closed) =>
      this.close(closed),
    );
    this.stack = [...this.stack, entry];
    return entry;
  }

  close(entry: Entry): void {
    const index = this.stack.indexOf(entry);
    if (index === -1) return;
    const closed = this.stack.slice(index).toReversed();
    this.stack = this.stack.slice(0, index);
    for (const each of closed) each.isOpen = false;
    if (this.#hosts === 0) {
      for (const each of closed) each.end();
      return;
    }
    this.leaving = [...this.leaving, ...closed];
  }

  ended(entry: Entry): void {
    if (!this.leaving.includes(entry)) return;
    this.leaving = this.leaving.filter((each) => each !== entry);
    entry.end();
  }

  host(): () => void {
    this.#hosts += 1;
    if (isDevelopment && this.#hosts > 1)
      console.warn(
        "More than one <Presenter> is rendered, so each presentation shows once for each of them. Render one <Presenter> at the root of the app.",
      );
    return () => {
      this.#hosts -= 1;
      if (this.#hosts > 0) return;
      const leaving = this.leaving;
      this.leaving = [];
      for (const each of leaving) each.end();
    };
  }
}

export const store = new PresentationStore();

const [readPresentation, setPresentation] = createContext<Presentation>();

/** Returns the dialog that this component is presented in, so its buttons can close it. Call it while the component initializes. */
export function getPresentation(): Presentation {
  return readPresentation();
}

export { setPresentation };
