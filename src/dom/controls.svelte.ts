import type { Attachment } from "svelte/attachments";
import { untrack } from "svelte";
import { isSet } from "./modifiers.ts";
import { numberOptions, NumberText } from "./number-text.ts";
import { strings } from "./strings.ts";

type Validated =
  | HTMLButtonElement
  | HTMLInputElement
  | HTMLSelectElement
  | HTMLTextAreaElement;

function on(value: unknown, type: unknown): "" | undefined {
  return type === "checkbox" && isSet(value) ? "" : undefined;
}

function switchRole(value: unknown, type: unknown): "switch" | undefined {
  return on(value, type) == null ? undefined : "switch";
}

function keep(event: Event): void {
  if (event.target === event.currentTarget) event.preventDefault();
}

const form: Attachment<HTMLFormElement> = (element) => {
  const reset = (event: Event): void => {
    if (event.target === element) event.preventDefault();
  };
  element.addEventListener("submit", keep);
  addEventListener("reset", reset, { capture: true });
  return () => {
    element.removeEventListener("submit", keep);
    removeEventListener("reset", reset, { capture: true });
  };
};

function fire(element: Element, isText: boolean): void {
  element.dispatchEvent(
    isText
      ? new InputEvent("input", {
          bubbles: true,
          composed: true,
          inputType: "insertReplacementText",
        })
      : new Event("input", { bubbles: true, composed: true }),
  );
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

const singleVariants = new Set([
  "automatic",
  "menu",
  "segmented",
  "wheel",
  "inline",
  "navigation",
]);
const multipleVariants = new Set(["automatic", "inline", "menu", "navigation"]);

function variantOf(select: HTMLSelectElement, value: unknown): string {
  const allowed = select.multiple ? multipleVariants : singleVariants;
  return typeof value === "string" && allowed.has(value) ? value : "automatic";
}

function sizeOf(select: HTMLSelectElement, variant: string): number | null {
  const rows = Math.max(
    select.options.length + select.querySelectorAll("optgroup").length,
    2,
  );
  if (variant === "inline" || (variant === "automatic" && select.multiple))
    return rows;
  return variant === "wheel" ? Math.min(rows, 5) : null;
}

function textOutside(node: Node, skipped: ReadonlyArray<Node>): string {
  if (skipped.includes(node)) return "";
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  let text = "";
  for (const child of node.childNodes) text += textOutside(child, skipped);
  return text;
}

function labelOf(
  control: HTMLElement & { labels: NodeListOf<HTMLLabelElement> | null },
  skipped: ReadonlyArray<Node>,
): string {
  const own = control.getAttribute("aria-label");
  if (own != null) return own;
  const parts: Array<string> = Array.from(control.labels ?? [], (label) =>
    textOutside(label, skipped),
  );
  return parts.join(" ").replaceAll(/\s+/g, " ").trim();
}

function setAttribute(
  element: Element,
  name: string,
  value: string | null,
): void {
  if (element.getAttribute(name) === value) return;
  if (value == null) {
    element.removeAttribute(name);
    return;
  }
  element.setAttribute(name, value);
}

class Segments {
  readonly #select: HTMLSelectElement;
  readonly #group = document.createElement("div");
  #radios: Array<[HTMLOptionElement, HTMLElement]> = [];

  readonly #click = (event: MouseEvent): void => {
    event.preventDefault();
    const { target } = event;
    const entry = this.#radios.find(
      ([, radio]) => target instanceof Node && radio.contains(target),
    );
    if (entry != null) this.#pick(entry);
  };

  readonly #key = (event: KeyboardEvent): void => {
    const isRightToLeft = getComputedStyle(this.#group).direction === "rtl";
    const steps: Readonly<Record<string, number>> = {
      ArrowDown: 1,
      ArrowUp: -1,
      ArrowRight: isRightToLeft ? -1 : 1,
      ArrowLeft: isRightToLeft ? 1 : -1,
      " ": 0,
    };
    const step = Object.hasOwn(steps, event.key) ? steps[event.key] : null;
    if (step == null || this.#select.matches(":disabled")) return;
    const enabled = this.#radios.filter(
      ([option]) => !option.matches(":disabled"),
    );
    const index = enabled.findIndex(([, radio]) => radio === event.target);
    const entry =
      enabled[(Math.max(index, 0) + step + enabled.length) % enabled.length];
    if (entry == null) return;
    event.preventDefault();
    this.#pick(entry);
  };

  constructor(select: HTMLSelectElement) {
    this.#select = select;
    this.#group.className = "sn-segmented";
    this.#group.setAttribute("role", "radiogroup");
    this.#group.addEventListener("click", this.#click);
    this.#group.addEventListener("keydown", this.#key);
    select.dataset.snSegmented = "";
    select.after(this.#group);
    this.render();
  }

  #pick(entry: [HTMLOptionElement, HTMLElement]): void {
    const [option, radio] = entry;
    if (this.#select.matches(":disabled") || option.matches(":disabled"))
      return;
    radio.focus();
    if (option.selected) return;
    option.selected = true;
    fire(this.#select, false);
    this.sync();
  }

  render(): void {
    this.#radios = [...this.#select.options].map((option) => {
      const radio = document.createElement("div");
      radio.className = "sn-segment";
      radio.setAttribute("role", "radio");
      radio.textContent = option.label;
      return [option, radio];
    });
    this.#group.replaceChildren(...this.#radios.map(([, radio]) => radio));
    this.sync();
  }

  sync(): void {
    const isDisabled = this.#select.matches(":disabled");
    const name = labelOf(this.#select, [this.#select, this.#group]);
    setAttribute(this.#group, "aria-label", name === "" ? null : name);
    setAttribute(this.#group, "aria-disabled", isDisabled ? "true" : null);
    const enabled = this.#radios.filter(
      ([option]) => !option.matches(":disabled"),
    );
    const current =
      enabled.find(([option]) => option.selected) ?? enabled[0] ?? null;
    for (const [option, radio] of this.#radios) {
      const isOff = isDisabled || option.matches(":disabled");
      setAttribute(radio, "aria-checked", String(option.selected));
      setAttribute(radio, "aria-disabled", isOff ? "true" : null);
      setAttribute(
        radio,
        "tabindex",
        !isDisabled && current?.[1] === radio ? "0" : "-1",
      );
    }
  }

  destroy(): void {
    this.#group.remove();
    delete this.#select.dataset.snSegmented;
  }
}

function applySize(
  select: HTMLSelectElement,
  size: number | null,
  original: string | null,
): void {
  setAttribute(select, "size", size == null ? original : String(size));
}

function select(
  variant: () => unknown,
  value: () => unknown,
): Attachment<HTMLSelectElement> {
  return (element) => {
    const original = element.getAttribute("size");
    let segments: Segments | null = null;
    let current = "automatic";
    const layout = (): void => {
      applySize(element, sizeOf(element, current), original);
      segments?.render();
    };
    $effect(() => {
      current = variantOf(element, variant());
      if (current === "segmented") segments ??= new Segments(element);
      else {
        segments?.destroy();
        segments = null;
      }
      layout();
    });
    $effect(() => {
      value();
      queueMicrotask(() => segments?.sync());
    });
    const observer = new MutationObserver(layout);
    observer.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["disabled", "label", "value", "selected", "aria-label"],
    });
    return () => {
      observer.disconnect();
      segments?.destroy();
      applySize(element, null, original);
    };
  };
}

const blockingTypes = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "date",
  "month",
  "week",
  "time",
  "datetime-local",
  "number",
]);

function isSubmitButton(element: Element): element is HTMLElement {
  return (
    (element instanceof HTMLButtonElement && element.type === "submit") ||
    (element instanceof HTMLInputElement &&
      (element.type === "submit" || element.type === "image"))
  );
}

function isValidated(element: Element): element is Validated {
  return (
    element instanceof HTMLButtonElement ||
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  );
}

function submitImplicitly(owner: HTMLFormElement): void {
  const controls = [...owner.elements];
  const button = controls.find((control) => isSubmitButton(control));
  if (button != null) {
    if (!button.matches(":disabled")) button.click();
    return;
  }
  const blocking = controls.filter(
    (control) =>
      control instanceof HTMLInputElement && blockingTypes.has(control.type),
  );
  if (blocking.length === 1) owner.requestSubmit();
}

function decimalsOf(value: number): number {
  return Math.min(String(value).split(".", 2)[1]?.length ?? 0, 20);
}

const mirrored = [
  "class",
  "style",
  "placeholder",
  "title",
  "tabindex",
  "enterkeyhint",
  "aria-label",
  "aria-labelledby",
  "aria-describedby",
  "aria-description",
];

function nativeValue(input: HTMLInputElement): string {
  const value: unknown = Reflect.get(
    HTMLInputElement.prototype,
    "value",
    input,
  );
  return typeof value === "string" ? value : "";
}

function setNative(
  input: HTMLInputElement,
  name: "value" | "valueAsNumber",
  next: string | number,
): void {
  Reflect.set(HTMLInputElement.prototype, name, next, input);
}

function nativeValidity(input: HTMLInputElement): ValidityState {
  const validity: unknown = Reflect.get(
    HTMLInputElement.prototype,
    "validity",
    input,
  );
  if (!(validity instanceof ValidityState)) throw new TypeError("No validity");
  return validity;
}

class NumberField {
  readonly #input: HTMLInputElement;
  readonly #field = document.createElement("input");
  readonly #observer = new MutationObserver(() => {
    this.#mirror();
  });
  #text: NumberText;
  #isBad = false;
  #step: string | null;

  readonly #contain = (event: Event): void => {
    event.stopPropagation();
  };

  readonly #typed = (): void => {
    this.#field.setCustomValidity("");
  };

  readonly #focus = (event: FocusEvent): void => {
    const { relatedTarget } = event;
    this.#input.dispatchEvent(new FocusEvent("focus", { relatedTarget }));
    this.#input.dispatchEvent(
      new FocusEvent("focusin", {
        bubbles: true,
        composed: true,
        relatedTarget,
      }),
    );
  };

  readonly #blur = (event: FocusEvent): void => {
    this.#commit();
    const { relatedTarget } = event;
    this.#input.dispatchEvent(new FocusEvent("blur", { relatedTarget }));
    this.#input.dispatchEvent(
      new FocusEvent("focusout", {
        bubbles: true,
        composed: true,
        relatedTarget,
      }),
    );
  };

  readonly #key = (event: KeyboardEvent): void => {
    if (event.isComposing) return;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (this.#field.readOnly) return;
      event.preventDefault();
      this.#stepBy(event.key === "ArrowUp" ? 1 : -1);
      return;
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    this.#commit();
    const owner = this.#input.form;
    if (owner != null) submitImplicitly(owner);
  };

  readonly #activate = (): void => {
    this.#field.focus();
  };

  readonly #invalid = (event: Event): void => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (!this.#isFirstInvalid()) return;
    this.#field.setCustomValidity(this.#input.validationMessage);
    this.#field.reportValidity();
  };

  constructor(input: HTMLInputElement, text: NumberText) {
    this.#input = input;
    this.#text = text;
    this.#step = input.getAttribute("step");
    const field = this.#field;
    field.type = "text";
    field.autocomplete = "off";
    field.setAttribute("form", "");
    for (const type of ["focusin", "focusout", "input", "change"])
      field.addEventListener(type, this.#contain);
    field.addEventListener("focus", this.#focus);
    field.addEventListener("blur", this.#blur);
    field.addEventListener("input", this.#typed);
    field.addEventListener("keydown", this.#key);
    input.addEventListener("click", this.#activate);
    input.addEventListener("invalid", this.#invalid);
    this.#override();
    input.dataset.snNumber = "";
    input.before(field);
    this.#mirror();
    this.#observer.observe(input, { attributes: true });
    this.#show();
  }

  #override(): void {
    const input = this.#input;
    const refresh = (): void => {
      this.#bad(false);
      this.#show();
    };
    Object.defineProperties(input, {
      value: {
        configurable: true,
        get: () => nativeValue(input),
        set: (next: string) => {
          setNative(input, "value", next);
          refresh();
        },
      },
      valueAsNumber: {
        configurable: true,
        get: (): number =>
          Number(
            Reflect.get(HTMLInputElement.prototype, "valueAsNumber", input),
          ),
        set: (next: number) => {
          setNative(input, "valueAsNumber", next);
          refresh();
        },
      },
      validity: { configurable: true, get: () => this.#validity() },
      focus: {
        configurable: true,
        value: (options?: FocusOptions) => {
          this.#field.focus(options);
        },
      },
      blur: {
        configurable: true,
        value: () => {
          this.#field.blur();
        },
      },
    });
  }

  #validity(): ValidityState {
    const native = nativeValidity(this.#input);
    if (!this.#isBad) return native;
    return {
      badInput: true,
      customError: false,
      patternMismatch: native.patternMismatch,
      rangeOverflow: native.rangeOverflow,
      rangeUnderflow: native.rangeUnderflow,
      stepMismatch: native.stepMismatch,
      tooLong: native.tooLong,
      tooShort: native.tooShort,
      typeMismatch: native.typeMismatch,
      valid: false,
      valueMissing: native.valueMissing,
    };
  }

  #current(): string {
    return nativeValue(this.#input);
  }

  #show(): void {
    const current = this.#current();
    this.#field.value =
      current === "" ? "" : this.#text.string(Number(current));
  }

  #bad(isBad: boolean): void {
    if (this.#isBad === isBad) return;
    this.#isBad = isBad;
    this.#input.setCustomValidity(isBad ? strings.enterANumber : "");
    setAttribute(this.#field, "aria-invalid", isBad ? "true" : null);
  }

  #write(next: string): void {
    setNative(this.#input, "value", next);
    fire(this.#input, true);
  }

  #commit(): void {
    const result = this.#text.commit(this.#field.value);
    if (result.kind === "rejected") {
      this.#bad(true);
      return;
    }
    this.#bad(false);
    const current = this.#current();
    if (result.kind === "cleared") {
      if (current !== "") this.#write("");
    } else if (current === "" || Number(current) !== result.value) {
      this.#write(String(result.value));
    }
    this.#show();
  }

  #stepBy(direction: number): void {
    const input = this.#input;
    const step = Number(this.#step);
    const size = Number.isFinite(step) && step > 0 ? step : 1;
    const lower = input.min === "" ? -Infinity : Number(input.min);
    const upper = input.max === "" ? Infinity : Number(input.max);
    const current = this.#current();
    const start =
      current === "" ? (Number.isFinite(lower) ? lower : 0) : Number(current);
    const digits = Math.max(decimalsOf(start), decimalsOf(size));
    const next = Math.min(
      Math.max(Number((start + direction * size).toFixed(digits)), lower),
      Math.max(lower, upper),
    );
    if (current !== "" && next === start) return;
    this.#bad(false);
    this.#write(String(next));
    this.#show();
  }

  #mirror(): void {
    const input = this.#input;
    const field = this.#field;
    for (const name of mirrored)
      setAttribute(field, name, input.getAttribute(name));
    if (
      !input.hasAttribute("aria-label") &&
      (field.labels?.length ?? 0) === 0
    ) {
      const name = labelOf(input, [field]);
      setAttribute(field, "aria-label", name === "" ? null : name);
    }
    setAttribute(
      field,
      "inputmode",
      input.getAttribute("inputmode") ?? "decimal",
    );
    setAttribute(field, "aria-required", input.required ? "true" : null);
    field.readOnly = input.readOnly;
    field.disabled = input.hasAttribute("disabled");
    const step = input.getAttribute("step");
    if (step === "any") return;
    this.#step = step;
    input.setAttribute("step", "any");
  }

  #isFirstInvalid(): boolean {
    const owner = this.#input.form;
    if (owner == null) return true;
    for (const control of owner.elements) {
      if (control === this.#input) return true;
      if (
        isValidated(control) &&
        control.willValidate &&
        !control.validity.valid
      )
        return false;
    }
    return true;
  }

  update(text: NumberText): void {
    this.#text = text;
    if (!this.#isBad) this.#show();
  }

  destroy(): void {
    const input = this.#input;
    this.#observer.disconnect();
    input.removeEventListener("click", this.#activate);
    input.removeEventListener("invalid", this.#invalid);
    for (const name of ["value", "valueAsNumber", "validity", "focus", "blur"])
      Reflect.deleteProperty(input, name);
    if (this.#isBad) input.setCustomValidity("");
    setAttribute(input, "step", this.#step);
    delete input.dataset.snNumber;
    this.#field.remove();
  }
}

function number(format: () => unknown): Attachment<HTMLInputElement> {
  return (input) => {
    let field: NumberField | null = null;
    $effect(() => {
      const options = input.type === "number" ? numberOptions(format()) : null;
      if (options == null) {
        field?.destroy();
        field = null;
        return;
      }
      const text = new NumberText(options);
      if (field == null) field = new NumberField(input, text);
      else field.update(text);
    });
    return () => {
      field?.destroy();
    };
  };
}

type SelectionBinding = {
  get: (...parts: Array<unknown>) => unknown;
  set: (
    range: { start: number; end: number },
    ...parts: Array<unknown>
  ) => void;
  parts?: () => Array<unknown>;
};

function rangeOf(value: unknown): { start: number; end: number } | null {
  if (typeof value !== "object" || value == null) return null;
  const { start, end } = value as Record<string, unknown>;
  return typeof start === "number" && typeof end === "number"
    ? { start, end }
    : null;
}

function partsOf(binding: SelectionBinding): Array<unknown> {
  return binding.parts?.() ?? [];
}

function selection(
  binding: SelectionBinding,
): Attachment<HTMLInputElement | HTMLTextAreaElement> {
  return (field) => {
    $effect(() => {
      const range = rangeOf(binding.get(...partsOf(binding)));
      if (range == null) return;
      if (
        field.selectionStart !== range.start ||
        field.selectionEnd !== range.end
      )
        field.setSelectionRange(range.start, range.end);
    });
    const report = (): void => {
      const start = field.selectionStart;
      if (start == null) return;
      const end = field.selectionEnd ?? start;
      const current = rangeOf(untrack(() => binding.get(...partsOf(binding))));
      if (current?.start === start && current.end === end) return;
      binding.set({ start, end }, ...untrack(() => partsOf(binding)));
    };
    const onDocument = (): void => {
      if (document.activeElement === field) report();
    };
    const events = ["select", "input", "keyup", "pointerup"];
    for (const type of events) field.addEventListener(type, report);
    document.addEventListener("selectionchange", onDocument);
    return () => {
      for (const type of events) field.removeEventListener(type, report);
      document.removeEventListener("selectionchange", onDocument);
    };
  };
}

const frame: Attachment<HTMLIFrameElement> = (element) => {
  if (element.hasAttribute("title")) return;
  const name = (): void => {
    const title = element.contentDocument?.title.trim() ?? "";
    const host = URL.parse(element.src)?.hostname ?? "";
    element.title =
      title === "" ? (host === "" ? strings.webContent : host) : title;
  };
  name();
  element.addEventListener("load", name);
  return () => {
    element.removeEventListener("load", name);
    element.removeAttribute("title");
  };
};

const file: Attachment<HTMLInputElement> = (element) => {
  const isNamed =
    (element.labels?.length ?? 0) > 0 ||
    element.hasAttribute("aria-label") ||
    element.hasAttribute("aria-labelledby");
  if (isNamed) return;
  element.setAttribute(
    "aria-label",
    element.multiple ? strings.chooseFiles : strings.chooseFile,
  );
  return () => {
    element.removeAttribute("aria-label");
  };
};

export default { on, switchRole, form, select, number, selection, frame, file };
