import { reversed } from "./builtins.ts";
import { platformObject } from "./platform.ts";

const legacyCodes: Record<string, number> = {
  IndexSizeError: 1,
  HierarchyRequestError: 3,
  WrongDocumentError: 4,
  InvalidCharacterError: 5,
  NoModificationAllowedError: 7,
  NotFoundError: 8,
  NotSupportedError: 9,
  InvalidStateError: 11,
  SyntaxError: 12,
  InvalidModificationError: 13,
  NamespaceError: 14,
  InvalidAccessError: 15,
  TypeMismatchError: 17,
  SecurityError: 18,
  NetworkError: 19,
  AbortError: 20,
  URLMismatchError: 21,
  QuotaExceededError: 22,
  TimeoutError: 23,
  InvalidNodeTypeError: 24,
  DataCloneError: 25,
};

export class DOMExceptionShim extends Error {
  readonly code: number;

  constructor(
    message = "",
    options: string | { name?: string; cause?: unknown } = "Error",
  ) {
    const name =
      typeof options === "string" ? options : (options.name ?? "Error");
    super(
      message,
      typeof options !== "string" && "cause" in options
        ? { cause: options.cause }
        : undefined,
    );
    Object.defineProperty(this, "name", { value: name, configurable: true });
    this.code = legacyCodes[name] ?? 0;
  }
}

type Listener =
  | { bivarianceHack(event: EventShim): unknown }["bivarianceHack"]
  | { handleEvent(event: EventShim): unknown };
type Registration = {
  listener: Listener;
  capture: boolean;
  once: boolean;
  passive: boolean;
  removed: boolean;
};

const dispatching = new WeakMap<EventShim, { passive: boolean }>();
const stopped = new WeakSet<EventShim>();
const canceled = new WeakSet<EventShim>();
const listeners = new WeakMap<
  EventTargetShim,
  Map<string, Array<Registration>>
>();
const parents = new WeakMap<EventTargetShim, EventTargetShim>();
const paths = new WeakMap<EventShim, Array<EventTargetShim>>();
const failed = new WeakSet<EventShim>();

export function setEventParent(
  target: EventTargetShim,
  parent: EventTargetShim,
): void {
  parents.set(target, parent);
}

export function hasListeners(target: EventTargetShim, type: string): boolean {
  return (listeners.get(target)?.get(type)?.length ?? 0) > 0;
}

export function hasListenerFailed(event: EventShim): boolean {
  return failed.has(event);
}

const trusted = new WeakSet<EventShim>();

export function trust<T extends EventShim>(event: T): T {
  trusted.add(event);
  return event;
}

const trustedAccessor: PropertyDescriptor = {
  get(this: EventShim): boolean {
    return trusted.has(this);
  },
  enumerable: true,
};

export class EventShim {
  static readonly NONE = 0;
  static readonly CAPTURING_PHASE = 1;
  static readonly AT_TARGET = 2;
  static readonly BUBBLING_PHASE = 3;

  static {
    platformObject(this.prototype);
  }

  readonly NONE = 0;
  readonly CAPTURING_PHASE = 1;
  readonly AT_TARGET = 2;
  readonly BUBBLING_PHASE = 3;

  readonly type: string;
  readonly bubbles: boolean;
  readonly cancelable: boolean;
  readonly composed: boolean;
  readonly timeStamp =
    typeof performance === "undefined" ? 0 : performance.now();
  declare readonly isTrusted: boolean;
  target: EventTargetShim | null = null;
  currentTarget: EventTargetShim | null = null;
  eventPhase = 0;
  cancelBubble = false;

  constructor(...[type, init = {}]: [type: string, init?: EventInit]) {
    const value: unknown = type;
    if (value === undefined)
      throw new TypeError('The "type" argument must be specified');
    Object.defineProperty(this, "isTrusted", trustedAccessor);
    this.type = type;
    this.bubbles = Boolean(init.bubbles);
    this.cancelable = Boolean(init.cancelable);
    this.composed = Boolean(init.composed);
  }

  get defaultPrevented(): boolean {
    return canceled.has(this);
  }

  get returnValue(): boolean {
    return !canceled.has(this);
  }

  get srcElement(): EventTargetShim | null {
    return this.target;
  }

  composedPath(): Array<EventTargetShim> {
    if (this.currentTarget == null) return [];
    return paths.get(this) ?? [this.currentTarget];
  }

  preventDefault(): void {
    if (this.cancelable && dispatching.get(this)?.passive !== true) {
      canceled.add(this);
    }
  }

  stopPropagation(): void {
    this.cancelBubble = true;
  }

  stopImmediatePropagation(): void {
    this.cancelBubble = true;
    stopped.add(this);
  }
}

export class CustomEventShim<T = unknown> extends EventShim {
  readonly detail: T | null;

  constructor(type: string, init: CustomEventInit<T> = {}) {
    super(type, init);
    this.detail = init.detail ?? null;
  }
}

export class KeyboardEventShim extends EventShim {
  readonly key: string;
  readonly code: string;
  readonly repeat: boolean;
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;

  constructor(type: string, init: KeyboardEventInit = {}) {
    super(type, init);
    this.key = init.key ?? "";
    this.code = init.code ?? "";
    this.repeat = init.repeat ?? false;
    this.altKey = init.altKey ?? false;
    this.ctrlKey = init.ctrlKey ?? false;
    this.metaKey = init.metaKey ?? false;
    this.shiftKey = init.shiftKey ?? false;
  }

  getModifierState(key: string): boolean {
    const held: Record<string, boolean> = {
      Alt: this.altKey,
      Control: this.ctrlKey,
      Meta: this.metaKey,
      Shift: this.shiftKey,
    };
    return held[key] ?? false;
  }
}

const handlerSlots = new WeakMap<EventTargetShim, Map<string, unknown>>();

export function eventHandlers(
  target: { prototype: EventTargetShim },
  names: Array<string>,
): void {
  for (const name of names)
    Object.defineProperty(target.prototype, `on${name}`, {
      get(this: EventTargetShim): unknown {
        return handlerSlots.get(this)?.get(name) ?? null;
      },
      set(this: EventTargetShim, value: unknown) {
        let slots = handlerSlots.get(this);
        if (slots == null) {
          slots = new Map();
          handlerSlots.set(this, slots);
        }
        slots.set(name, typeof value === "function" ? value : null);
      },
      enumerable: true,
      configurable: true,
    });
}

export function report(error: unknown): void {
  if (typeof reportError === "function") reportError(error);
  else console.error(error);
}

export class EventTargetShim {
  static {
    platformObject(this.prototype);
  }

  addEventListener(
    type: string,
    listener: Listener | null,
    options: boolean | AddEventListenerOptions = {},
  ): void {
    const settings =
      typeof options === "boolean" ? { capture: options } : options;
    const isCapture = Boolean(settings.capture);
    const isOnce = Boolean(settings.once);
    const isPassive = Boolean(settings.passive);
    const { signal } = settings;
    if (listener == null || signal?.aborted === true) return;
    let byType = listeners.get(this);
    if (byType == null) {
      byType = new Map();
      listeners.set(this, byType);
    }
    let registrations = byType.get(type);
    if (registrations == null) {
      registrations = [];
      byType.set(type, registrations);
    }
    if (
      registrations.some(
        (entry) => entry.listener === listener && entry.capture === isCapture,
      )
    ) {
      return;
    }
    const registration: Registration = {
      listener,
      capture: isCapture,
      once: isOnce,
      passive: isPassive,
      removed: false,
    };
    registrations.push(registration);
    signal?.addEventListener("abort", () =>
      this.removeEventListener(type, listener, { capture: isCapture }),
    );
  }

  removeEventListener(
    type: string,
    listener: Listener | null,
    options: boolean | EventListenerOptions = {},
  ): void {
    const isCapture = Boolean(
      typeof options === "boolean" ? options : options.capture,
    );
    const registrations = listeners.get(this)?.get(type);
    if (registrations == null) return;
    const index = registrations.findIndex(
      (entry) => entry.listener === listener && entry.capture === isCapture,
    );
    if (index === -1) return;
    const [registration] = registrations.splice(index, 1);
    if (registration != null) registration.removed = true;
  }

  dispatchEvent(event: EventShim | Event): boolean {
    if (!(event instanceof EventShim)) {
      throw new TypeError('The "event" argument must be an instance of Event');
    }
    if (dispatching.has(event)) {
      throw new DOMExceptionShim(
        "The event is already being dispatched",
        "InvalidStateError",
      );
    }
    const path: Array<EventTargetShim> = [this];
    for (
      let parent = parents.get(this);
      parent != null;
      parent = parents.get(parent)
    )
      path.push(parent);
    event.target = this;
    paths.set(event, path);
    const ancestors = path.slice(1);
    for (const node of reversed(ancestors)) {
      if (event.cancelBubble) break;
      invoke(node, event, EventShim.CAPTURING_PHASE);
    }
    if (!event.cancelBubble) invoke(this, event, EventShim.AT_TARGET);
    if (event.bubbles)
      for (const node of ancestors) {
        if (event.cancelBubble) break;
        invoke(node, event, EventShim.BUBBLING_PHASE);
      }
    dispatching.delete(event);
    paths.delete(event);
    event.currentTarget = null;
    event.eventPhase = EventShim.NONE;
    return !event.defaultPrevented;
  }
}

function invoke(node: EventTargetShim, event: EventShim, phase: number): void {
  event.currentTarget = node;
  event.eventPhase = phase;
  const registrations = [...(listeners.get(node)?.get(event.type) ?? [])];
  for (const registration of registrations) {
    if (registration.removed) continue;
    if (phase === EventShim.CAPTURING_PHASE && !registration.capture) continue;
    if (phase === EventShim.BUBBLING_PHASE && registration.capture) continue;
    if (registration.once)
      node.removeEventListener(event.type, registration.listener, registration);
    dispatching.set(event, { passive: registration.passive });
    try {
      const { listener } = registration;
      if (typeof listener === "function") listener.call(node, event);
      else listener.handleEvent(event);
    } catch (error) {
      failed.add(event);
      report(error);
    }
    if (stopped.has(event)) return;
  }
  const handler: unknown = Reflect.get(node, `on${event.type}`);
  if (typeof handler !== "function" || phase === EventShim.CAPTURING_PHASE)
    return;
  dispatching.set(event, { passive: false });
  try {
    if (handler.call(node, event) === false) event.preventDefault();
  } catch (error) {
    failed.add(event);
    report(error);
  }
}
