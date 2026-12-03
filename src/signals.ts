import { createSubscriber } from "svelte/reactivity";
import type { AnimationOptions } from "./elements.ts";
import type {
  Binding,
  DragState,
  Expression,
  ScrollState,
} from "./signals-ir.ts";
import { attachSignal } from "./renderer.ts";
import { resting } from "./signals-ir.ts";

export { clamp, interpolate } from "./signals-ir.ts";

export type { DragState, ScrollState } from "./signals-ir.ts";

export type DragOptions = {
  distance?: number;
  release?: AnimationOptions;
  onend?: (state: DragState) => void;
};

type Attachment = (node: unknown) => () => void;

export type DragSignal = Attachment & Readonly<DragState>;
export type ScrollSignal = Attachment & Readonly<ScrollState>;

type State = DragState | ScrollState;

class Source<S extends State> {
  static nextId = 1;
  readonly #listeners = new Set<() => void>();
  readonly id = Source.nextId++;
  readonly kind: string;
  readonly rest: S;
  readonly options: Record<string, unknown>;
  readonly onend: ((state: S) => void) | undefined;
  isLive = true;
  values: S;
  readonly subscribe = createSubscriber((update) => {
    this.#listeners.add(update);
    return () => this.#listeners.delete(update);
  });

  constructor(
    kind: string,
    rest: S,
    options: Record<string, unknown>,
    onend?: (state: S) => void,
  ) {
    this.kind = kind;
    this.rest = rest;
    this.values = rest;
    this.options = options;
    this.onend = onend;
  }

  set(values: S): void {
    this.values = values;
    for (const update of this.#listeners) update();
  }

  receive(values: Record<string, unknown>, phase: string): void {
    this.set({ ...this.rest, ...values });
    if (phase !== "end") return;
    try {
      this.onend?.(this.values);
    } catch (error) {
      setTimeout(() => {
        throw error;
      }, 0);
    }
    this.set(this.rest);
  }

  descriptor(): { id: number } & Record<string, unknown> {
    return {
      id: this.id,
      kind: this.kind,
      live: this.isLive,
      end: this.onend != null,
      ...this.options,
    };
  }
}

type Receiver = {
  receive: (values: Record<string, unknown>, phase: string) => void;
};

const attached = new Map<number, Receiver>();
const sources = new WeakMap<object, { id: number; isLive: boolean }>();

globalThis.__svelteSignal = (id, values, phase) => {
  attached.get(id)?.receive(values, phase);
};

function signal<S extends State>(source: Source<S>): Attachment & Readonly<S> {
  const attach: Attachment = (node) => {
    const detach = attachSignal(node, source.descriptor());
    attached.set(source.id, source);
    return () => {
      detach();
      if (attached.get(source.id) === source) attached.delete(source.id);
    };
  };
  for (const key of Object.keys(source.rest))
    Object.defineProperty(attach, key, {
      enumerable: true,
      get() {
        source.subscribe();
        return Reflect.get(source.values, key);
      },
    });
  sources.set(attach, source);
  return attach as Attachment & Readonly<S>;
}

export function drag(options: DragOptions = {}): DragSignal {
  const { onend, ...rest } = options;
  return signal(new Source("drag", resting.drag, rest, onend));
}

export function scroll(): ScrollSignal {
  return signal(new Source("scroll", resting.scroll, {}));
}

const ticks = createSubscriber((update) => {
  let frame = requestAnimationFrame(function tick() {
    update();
    frame = requestAnimationFrame(tick);
  });
  return () => {
    cancelAnimationFrame(frame);
  };
});

export const time: { readonly seconds: number } = {
  get seconds() {
    ticks();
    return __nativeNow() / 1000;
  },
};

export function placed<T extends object>(signal: T): T {
  const source = sources.get(signal);
  if (source != null) source.isLive = false;
  return signal;
}

export function bound(
  expression: Expression,
  signals: Array<object>,
  params: Array<unknown>,
): Binding {
  return {
    $derive: expression,
    sources: signals.map((item) => sources.get(item)?.id ?? 0),
    params,
  };
}
