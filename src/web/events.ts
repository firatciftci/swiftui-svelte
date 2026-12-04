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

declare const __SVELTENATIVE_DEV__: boolean | undefined;

const isDevelopment =
  typeof __SVELTENATIVE_DEV__ !== "undefined" && __SVELTENATIVE_DEV__;

const warnings = { isUncancelableWarned: false };

function warnUncancelable(): void {
  if (warnings.isUncancelableWarned) return;
  warnings.isUncancelableWarned = true;
  console.warn(
    String.raw`This keydown can't be canceled, because the system handled the key before Svelte Native received it. To keep characters out of a text field, filter them in a function binding such as bind:value={() => code, (value) => (code = value.replaceAll(/\D/g, ""))}, which also works for the on-screen keyboard.`,
  );
}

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
    } else if (isDevelopment && this.type === "keydown" && trusted.has(this)) {
      warnUncancelable();
    }
  }

  stopPropagation(): void {
    this.cancelBubble = true;
  }

  initEvent(type: string, isBubbling = false, isCancelable = false): void {
    if (this.eventPhase === EventShim.NONE)
      Object.assign(this, {
        type,
        bubbles: isBubbling,
        cancelable: isCancelable,
      });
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

export class UIEventShim extends EventShim {
  readonly detail: number;
  readonly view = null;

  constructor(type: string, init: UIEventInit = {}) {
    super(type, init);
    this.detail = init.detail ?? 0;
  }

  get which(): number {
    return 0;
  }
}

class ModifierEventShim extends UIEventShim {
  readonly altKey: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;

  constructor(type: string, init: EventModifierInit = {}) {
    super(type, init);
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

const keyCodes: Record<string, number> = {
  Backspace: 8,
  Tab: 9,
  Enter: 13,
  Shift: 16,
  Control: 17,
  Alt: 18,
  Escape: 27,
  " ": 32,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Delete: 46,
  Meta: 91,
};

export class KeyboardEventShim extends ModifierEventShim {
  static readonly DOM_KEY_LOCATION_STANDARD = 0;
  static readonly DOM_KEY_LOCATION_LEFT = 1;
  static readonly DOM_KEY_LOCATION_RIGHT = 2;
  static readonly DOM_KEY_LOCATION_NUMPAD = 3;
  readonly DOM_KEY_LOCATION_STANDARD = 0;
  readonly DOM_KEY_LOCATION_LEFT = 1;
  readonly DOM_KEY_LOCATION_RIGHT = 2;
  readonly DOM_KEY_LOCATION_NUMPAD = 3;
  readonly key: string;
  readonly code: string;
  readonly location: number;
  readonly repeat: boolean;
  readonly isComposing: boolean;

  constructor(type: string, init: KeyboardEventInit = {}) {
    super(type, init);
    this.key = init.key ?? "";
    this.code = init.code ?? "";
    this.location = init.location ?? 0;
    this.repeat = init.repeat ?? false;
    this.isComposing = init.isComposing ?? false;
  }

  get charCode(): number {
    return this.type === "keypress" && [...this.key].length === 1
      ? (this.key.codePointAt(0) ?? 0)
      : 0;
  }

  get keyCode(): number {
    if (this.type === "keypress") return this.charCode;
    if ([...this.key].length === 1)
      return this.key.toUpperCase().codePointAt(0) ?? 0;
    return keyCodes[this.key] ?? 0;
  }

  override get which(): number {
    return this.keyCode;
  }
}

type PositionedEventInit = MouseEventInit & {
  offsetX?: number;
  offsetY?: number;
};

export class MouseEventShim extends ModifierEventShim {
  readonly screenX: number;
  readonly screenY: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly button: number;
  readonly buttons: number;
  readonly relatedTarget: EventTargetShim | null;
  readonly movementX = 0;
  readonly movementY = 0;

  constructor(type: string, init: PositionedEventInit = {}) {
    super(type, init);
    this.screenX = init.screenX ?? 0;
    this.screenY = init.screenY ?? 0;
    this.clientX = init.clientX ?? 0;
    this.clientY = init.clientY ?? 0;
    this.offsetX = init.offsetX ?? this.clientX;
    this.offsetY = init.offsetY ?? this.clientY;
    this.button = init.button ?? 0;
    this.buttons = init.buttons ?? 0;
    this.relatedTarget = toTarget(init.relatedTarget);
  }

  get x(): number {
    return this.clientX;
  }

  get y(): number {
    return this.clientY;
  }

  get layerX(): number {
    return this.clientX;
  }

  get layerY(): number {
    return this.clientY;
  }

  override get which(): number {
    return this.button + 1;
  }

  get pageX(): number {
    return this.clientX;
  }

  get pageY(): number {
    return this.clientY;
  }
}

export class PointerEventShim extends MouseEventShim {
  readonly pointerId: number;
  readonly pointerType: string;
  readonly isPrimary: boolean;
  readonly width: number;
  readonly height: number;
  readonly pressure: number;
  readonly tangentialPressure: number;
  readonly tiltX: number;
  readonly tiltY: number;
  readonly twist: number;
  readonly altitudeAngle: number;
  readonly azimuthAngle: number;
  readonly persistentDeviceId = 0;

  constructor(type: string, init: PointerEventInit & PositionedEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? "";
    this.isPrimary = init.isPrimary ?? false;
    this.width = init.width ?? 1;
    this.height = init.height ?? 1;
    this.pressure = init.pressure ?? 0;
    this.tangentialPressure = init.tangentialPressure ?? 0;
    this.tiltX = init.tiltX ?? 0;
    this.tiltY = init.tiltY ?? 0;
    this.twist = init.twist ?? 0;
    this.altitudeAngle = init.altitudeAngle ?? Math.PI / 2;
    this.azimuthAngle = init.azimuthAngle ?? 0;
  }

  getCoalescedEvents(): Array<PointerEventShim> {
    return [];
  }

  getPredictedEvents(): Array<PointerEventShim> {
    return [];
  }
}

export class GestureEventShim extends UIEventShim {
  readonly scale: number;
  readonly rotation: number;

  constructor(
    type: string,
    init: UIEventInit & { scale?: number; rotation?: number } = {},
  ) {
    super(type, init);
    this.scale = init.scale ?? 1;
    this.rotation = init.rotation ?? 0;
  }
}

export class FocusEventShim extends UIEventShim {
  readonly relatedTarget: EventTargetShim | null;

  constructor(type: string, init: FocusEventInit = {}) {
    super(type, init);
    this.relatedTarget = toTarget(init.relatedTarget);
  }
}

export class InputEventShim extends UIEventShim {
  readonly data: string | null;
  readonly dataTransfer: DataTransfer | null;
  readonly inputType: string;
  readonly isComposing: boolean;

  constructor(type: string, init: InputEventInit = {}) {
    super(type, init);
    this.data = init.data ?? null;
    this.inputType = init.inputType ?? "";
    this.isComposing = init.isComposing ?? false;
    this.dataTransfer = init.dataTransfer ?? null;
  }

  getTargetRanges(): Array<never> {
    return [];
  }
}

export class SubmitEventShim extends EventShim {
  readonly submitter: EventTargetShim | null;

  constructor(
    type: string,
    init: Omit<SubmitEventInit, "submitter"> & { submitter?: unknown } = {},
  ) {
    super(type, init);
    this.submitter = toTarget(init.submitter);
  }
}

export class ToggleEventShim extends EventShim {
  readonly newState: string;
  readonly oldState: string;

  constructor(type: string, init: ToggleEventInit = {}) {
    super(type, init);
    this.newState = init.newState ?? "";
    this.oldState = init.oldState ?? "";
  }

  get source(): null {
    return null;
  }
}

function toTarget(value: unknown): EventTargetShim | null {
  return value instanceof EventTargetShim ? value : null;
}

export function isImmediatelyStopped(event: EventShim): boolean {
  return stopped.has(event);
}

export function setEventPath(
  event: EventShim,
  path: Array<EventTargetShim> | null,
): void {
  if (path == null) paths.delete(event);
  else paths.set(event, path);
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

const formats: Readonly<Record<string, string>> = {
  text: "text/plain",
  url: "text/uri-list",
};

function formatOf(format: string): string {
  const lowered = format.toLowerCase();
  return formats[lowered] ?? lowered;
}

export class DataTransferItemShim {
  readonly #data: string;
  readonly kind = "string";
  readonly type: string;

  constructor(type: string, data: string) {
    this.type = type;
    this.#data = data;
  }

  getAsString(callback: ((data: string) => void) | null): void {
    if (callback != null) queueMicrotask(() => callback(this.#data));
  }

  getAsFile(): null {
    return null;
  }
}

export class DataTransferShim {
  readonly #data = new Map<string, string>();
  readonly #dropped: Array<DataTransferItemShim> = [];
  dropEffect: "copy" | "link" | "move" | "none" = "none";
  effectAllowed = "uninitialized";
  readonly files: ReadonlyArray<never> = [];

  constructor(items: ReadonlyArray<Readonly<Record<string, string>>> = []) {
    const first = Object.entries(items[0] ?? {});
    for (const [format, data] of first) this.#data.set(format, data);
    for (const item of items) {
      const entries = Object.entries(item);
      for (const [format, data] of entries)
        this.#dropped.push(new DataTransferItemShim(format, data));
    }
  }

  get types(): Array<string> {
    return [...this.#data].map(([format]) => format);
  }

  get items(): Array<DataTransferItemShim> {
    if (this.#dropped.length > 0) return [...this.#dropped];
    return [...this.#data].map(
      ([format, data]) => new DataTransferItemShim(format, data),
    );
  }

  getData(format: string): string {
    return this.#data.get(formatOf(format)) ?? "";
  }

  setData(format: string, data: string): void {
    this.#data.set(formatOf(format), data);
  }

  clearData(format?: string): void {
    if (format == null) this.#data.clear();
    else this.#data.delete(formatOf(format));
  }

  setDragImage(): void {}

  toJSON(): Record<string, string> {
    return Object.fromEntries(this.#data);
  }
}

export class DragEventShim extends MouseEventShim {
  readonly dataTransfer: DataTransferShim | null;

  constructor(
    type: string,
    init: PositionedEventInit & { dataTransfer?: DataTransferShim | null } = {},
  ) {
    super(type, init);
    this.dataTransfer = init.dataTransfer ?? null;
  }
}
