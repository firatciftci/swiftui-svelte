import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { flushSync } from "svelte";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FileShim } from "@sveltenative/core/web/blob";
import { handleOf as facadeOf } from "@sveltenative/core/renderer";
import {
  FileListShim,
  installFileHost,
  nativeFile,
} from "@sveltenative/core/web/blob";
import {
  CustomEventShim,
  DOMExceptionShim,
  EventShim,
  FocusEventShim,
  InputEventShim,
  KeyboardEventShim,
  MouseEventShim,
  PointerEventShim,
  SubmitEventShim,
  ToggleEventShim,
  UIEventShim,
} from "@sveltenative/core/web/events";
import { FormDataShim } from "@sveltenative/core/web/fetch";
import {
  byTestId,
  dispatch,
  edit,
  find,
  invocations,
  mountComponent,
  reset,
  settle,
} from "./bridge.ts";
import Activation from "./components/Activation.svelte";
import { activated, controls } from "./components/activation.ts";
import Events from "./components/Events.svelte";
import { dropped, entries, events, forms, seen } from "./components/events.ts";
import FileInputs from "./components/FileInputs.svelte";
import FormEntries from "./components/FormEntries.svelte";
import NativeEvents from "./components/NativeEvents.svelte";
import NativeHover from "./components/NativeHover.svelte";
import SnEventPaths from "./components/SnEventPaths.svelte";
import ValidityCases from "./components/ValidityCases.svelte";
import cases from "./fixtures/validity.json";

let unmount: (() => void) | undefined;
const opened: Array<unknown> = [];

function state(): unknown {
  return byTestId("state")?.children[0]?.text;
}

function isCanceled(
  id: string,
  type: string,
  payload: unknown = null,
): boolean {
  return globalThis.__svelteDispatch(byTestId(id)?.id ?? -1, type, payload);
}

async function act(change: () => void): Promise<void> {
  change();
  flushSync();
  await settle();
}

beforeEach(async () => {
  reset();
  events.length = 0;
  seen.length = 0;
  opened.length = 0;
  const call = globalThis.__nativeCall;
  vi.stubGlobal(
    "__nativeCall",
    (
      id: number,
      module: string,
      method: string,
      json: string,
      buffers: Array<Uint8Array>,
    ) => {
      if (module === "links" && method === "open")
        opened.push(...(JSON.parse(json) as Array<unknown>));
      else call(id, module, method, json, buffers);
    },
  );
  unmount = mountComponent(Events);
  flushSync();
  await settle();
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.unstubAllGlobals();
});

describe("events on HTML elements", () => {
  it("wraps a tap in a trusted PointerEvent whose targets are element facades", async () => {
    await act(() => dispatch(byTestId("inner"), "click"));
    const [event] = seen;
    expect(event).toBeInstanceOf(PointerEvent);
    expect(event).toBeInstanceOf(MouseEvent);
    expect(event?.isTrusted).toBe(true);
    expect(event?.bubbles).toBe(true);
    expect(event?.cancelable).toBe(true);
    expect(event?.currentTarget).toBeNull();
    expect(event?.eventPhase).toBe(Event.NONE);
    expect((event?.target as HTMLButtonElement | null)?.tagName).toBe("BUTTON");
  });

  it("gives input handlers an InputEvent and reads the value from the target", async () => {
    await act(() => edit(byTestId("name"), "input", "value", "ada"));
    const [event] = seen;
    expect(event).toBeInstanceOf(InputEvent);
    const target = event?.target as HTMLInputElement | null;
    expect(target?.value).toBe("ADA");
    expect(target?.selectionStart).toBeNull();
    expect(target?.files).toBeNull();
    expect(target?.validity.valid).toBe(true);
    expect(target?.form?.tagName).toBe("FORM");
    expect(state()).toBe("ADA|false|||");
    expect(byTestId("name")?.attributes.get("value")).toBe("ADA");
  });

  it("reads checked from a checkbox target", async () => {
    await act(() => edit(byTestId("agree"), "change", "checked", true));
    expect(state()).toBe("|true|||");
  });

  it("tells the host when a handler cancels a key press", () => {
    const isPressCanceled = (characters: string): boolean =>
      isCanceled("digits", "keypress", {
        key: characters,
        characters,
        modifiers: [],
        phase: "down",
      });
    expect(isPressCanceled("7")).toBe(true);
    expect(isPressCanceled("a")).toBe(false);
    expect(isCanceled("name", "input", "ada")).toBe(false);
    expect(isCanceled("link", "click")).toBe(true);
    expect(isCanceled("inner", "click")).toBe(false);
  });

  it("warns once when a handler cancels a hardware keydown", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const trusted: Array<boolean> = [];
    const cancel = (event: Event): void => {
      trusted.push(event.isTrusted);
      event.preventDefault();
    };
    addEventListener("keydown", cancel);
    try {
      const key = JSON.stringify({ type: "keydown", key: "a", code: "KeyA" });
      globalThis.__svelteKey(key);
      globalThis.__svelteKey(key);
      expect(trusted).toEqual([true, true]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toContain("bind:value");
    } finally {
      removeEventListener("keydown", cancel);
      warn.mockRestore();
    }
  });

  it("maps a key press onto a KeyboardEvent with DOM key names", async () => {
    await act(() =>
      dispatch(byTestId("keys"), "keypress", {
        key: "right",
        characters: "",
        modifiers: ["shift"],
        phase: "down",
      }),
    );
    expect(seen[0]).toBeInstanceOf(KeyboardEvent);
    expect(events).toEqual(["key ArrowRight true"]);
  });

  it("synthesizes a bubbling focusin after focus", async () => {
    await act(() => dispatch(byTestId("name"), "focus"));
    expect(events).toEqual(["focusin FocusEvent"]);
  });

  it("keeps payload handlers on sn- elements", async () => {
    await act(() => edit(find("sn-search"), "input", "text", "pears"));
    expect(events).toEqual(["search string"]);
  });
});

describe("propagation", () => {
  it("runs capture, target, and bubbling listeners in DOM order", async () => {
    await act(() => dispatch(byTestId("inner"), "click"));
    expect(events).toEqual([
      `capture ${Event.CAPTURING_PHASE}`,
      `inner ${Event.AT_TARGET}`,
      `box ${Event.BUBBLING_PHASE} inner`,
    ]);
  });

  it("bubbles input to the form with the control as the target", async () => {
    await act(() => edit(byTestId("name"), "input", "value", "ada"));
    expect(events).toEqual([`form input input ${Event.BUBBLING_PHASE}`]);
  });

  it("stops the remaining listeners and ancestors with stopImmediatePropagation", async () => {
    await act(() => dispatch(byTestId("stopper"), "click"));
    expect(events).toEqual([`capture ${Event.CAPTURING_PHASE}`, "stopper"]);
  });

  it("skips the target's own listeners when a capture listener on it stops propagation", async () => {
    await act(() => dispatch(byTestId("halted"), "click"));
    expect(events).toEqual([`capture ${Event.CAPTURING_PHASE}`, "halt"]);
  });

  it("calls a function handler with the element as this", async () => {
    await act(() => dispatch(byTestId("self"), "click"));
    expect(events).toEqual([
      `capture ${Event.CAPTURING_PHASE}`,
      "this true",
      `box ${Event.BUBBLING_PHASE} `,
    ]);
  });

  it("stops at the target with stopPropagation", async () => {
    await act(() => edit(byTestId("bound"), "input", "value", "hi"));
    expect(events).toEqual([]);
  });
});

describe("default actions", () => {
  it("records preventDefault on a submit and exposes the form's controls", async () => {
    await act(() => edit(byTestId("name"), "input", "value", "ada"));
    seen.length = 0;
    await act(() => dispatch(byTestId("form"), "submit", { name: "ADA" }));
    expect(seen[0]).toBeInstanceOf(SubmitEvent);
    expect(seen[0]?.defaultPrevented).toBe(true);
    expect(events).toContain("submit true");
    expect(state()).toBe("ADA|false|||ADA");
  });

  it("keeps a link from opening when its handler prevents the default", async () => {
    await act(() => dispatch(byTestId("link"), "click"));
    expect(opened).toEqual([]);
  });
});

describe("bindings next to handlers", () => {
  it("updates the bound value and the handler's copy from one edit", async () => {
    await act(() => edit(byTestId("bound"), "input", "value", "hi"));
    expect(state()).toBe("|false|hi|hi|");
    expect(byTestId("bound")?.attributes.get("value")).toBe("hi");
  });
});

describe("the FormData of a form", () => {
  beforeEach(async () => {
    unmount?.();
    reset();
    entries.length = 0;
    forms.length = 0;
    vi.stubGlobal("FormData", FormDataShim);
    unmount = mountComponent(FormEntries);
    flushSync();
    await settle();
  });

  it("collects the named, enabled, and checked controls in tree order", async () => {
    await act(() => edit(byTestId("title"), "input", "value", "final"));
    await act(() => edit(byTestId("on"), "change", "checked", true));
    await act(() => dispatch(byTestId("entries"), "submit", {}));
    expect(entries).toEqual([
      "title=final",
      "count=3",
      "tags=news",
      "plain=on",
      "size=m",
      "color=blue",
      "days=mon",
      "days=wed",
      "notes=hi",
    ]);
  });

  it("reports a number field's bad input as an empty, invalid value", async () => {
    await act(() => dispatch(byTestId("count"), "badinput", true));
    await act(() => dispatch(byTestId("entries"), "submit", {}));
    expect(entries).toContain("count=");
    const count = forms[0]?.elements.namedItem(
      "count",
    ) as HTMLInputElement | null;
    expect(count?.validity.badInput).toBe(true);
    expect(count?.validity.valid).toBe(false);
    expect(count?.valueAsNumber).toBeNaN();
    await act(() => dispatch(byTestId("count"), "badinput", false));
    expect(count?.validity.valid).toBe(true);
    expect(count?.value).toBe("3");
  });

  it("adds the submitter and checks that it submits this form", async () => {
    await act(() => dispatch(byTestId("entries"), "submit", {}));
    const form = forms[0];
    if (form == null) throw new Error("the form didn't submit");
    const save = form.elements.namedItem("action");
    const title = form.elements.namedItem("title");
    expect(
      new FormData(form, save as HTMLButtonElement).getAll("action"),
    ).toEqual(["save"]);
    expect(new FormData(form).has("reset")).toBe(false);
    const sizes = form.elements.namedItem("size") as RadioNodeList | null;
    expect(sizes).toHaveLength(2);
    expect(sizes?.value).toBe("m");
    expect(new FormData(form).get("size")).toBe("m");
    expect(form.elements.namedItem("title")).toHaveProperty("tagName", "INPUT");
    expect(() => new FormData(form, title as HTMLInputElement)).toThrow(
      TypeError,
    );
    expect(() => {
      Reflect.construct(FormData, [save]);
    }).toThrow(TypeError);
  });
});

describe("form validity", () => {
  beforeEach(async () => {
    unmount?.();
    reset();
    forms.length = 0;
    unmount = mountComponent(ValidityCases, { cases });
    flushSync();
    await settle();
    await act(() => dispatch(byTestId("cases"), "submit", {}));
  });

  it("follows the HTML constraints in the table the host's tests share", () => {
    const controls = [...(forms[0]?.elements ?? [])] as Array<HTMLInputElement>;
    expect(
      cases.map((entry, index) => ({
        ...entry,
        valid: controls[index]?.validity.valid,
      })),
    ).toEqual(cases);
  });

  it("counts a required radio as filled when another in its group is checked", () => {
    const controls = (
      [...(forms[0]?.elements ?? [])] as Array<HTMLInputElement>
    ).slice(cases.length);
    expect(controls.map((control) => control.validity.valueMissing)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("fires invalid at each invalid control from checkValidity", () => {
    const form = forms[0];
    const fired: Array<string> = [];
    for (const control of [
      ...(form?.elements ?? []),
    ] as Array<HTMLInputElement>)
      control.addEventListener("invalid", () => {
        fired.push(control.name);
      });
    expect(form?.checkValidity()).toBe(false);
    expect(fired).toContain("tone");
  });
});

async function handleOf(id: string): Promise<HTMLElement> {
  seen.length = 0;
  await act(() => dispatch(byTestId(id), "click", null));
  opened.length = 0;
  const target = seen[0]?.target;
  if (target == null) throw new Error(`no handle for ${id}`);
  return target as HTMLElement;
}

describe("events of native elements", () => {
  beforeEach(async () => {
    unmount?.();
    reset();
    seen.length = 0;
    unmount = mountComponent(NativeEvents);
    flushSync();
    await settle();
  });

  it("turn a tap into a click that skips the elements around it with their own tap", async () => {
    expect(byTestId("card")?.attributes.get("listens")).toEqual(["tap"]);
    expect(byTestId("action")?.attributes.get("listens")).toBeUndefined();
    await act(() => dispatch(byTestId("word"), "tap", { x: 4, y: 8 }));
    await act(() => dispatch(byTestId("action"), "click"));
    expect(
      seen.map((event) => {
        const click = event as PointerEvent;
        return [
          click.type,
          (event.target as HTMLElement | null)?.getAttribute("testid"),
          click.offsetX,
          click.offsetY,
          click.detail,
        ];
      }),
    ).toEqual([
      ["click", "word", 4, 8, 2],
      ["click", "action", 0, 0, 1],
      ["click", "action", 0, 0, 1],
    ]);
  });

  it("turn the host's hover into pointer events that skip the elements around it with their own", async () => {
    expect(byTestId("hover-card")?.attributes.get("listens")).toEqual([
      "hover",
      "pointer",
    ]);
    expect(byTestId("hover-word")?.attributes.get("listens")).toEqual([
      "hover",
      "pointer",
    ]);
    await act(() =>
      dispatch(byTestId("hover-word"), "hover", {
        phase: "enter",
        location: { x: 3, y: 5 },
      }),
    );
    await act(() =>
      dispatch(byTestId("hover-word"), "hover", { phase: "exit" }),
    );
    await act(() =>
      dispatch(byTestId("hover-card"), "hover", {
        phase: "move",
        location: { x: 2, y: 9 },
      }),
    );
    expect(
      seen.map((event) => {
        const pointer = event as PointerEvent;
        return [
          pointer.type,
          (event.target as HTMLElement | null)?.getAttribute("testid"),
          pointer.offsetX,
          pointer.pointerType,
        ];
      }),
    ).toEqual([
      ["pointerenter", "hover-word", 3, "mouse"],
      ["pointermove", "hover-word", 3, "mouse"],
      ["pointerleave", "hover-word", 0, "mouse"],
      ["pointermove", "hover-card", 2, "mouse"],
    ]);
  });

  it("give the window position in clientX and the element's own in offsetX", async () => {
    await act(() =>
      dispatch(byTestId("word"), "tap", {
        x: 4,
        y: 8,
        client: { x: 24, y: 108 },
      }),
    );
    await act(() =>
      dispatch(byTestId("hover-card"), "hover", {
        phase: "move",
        location: { x: 2, y: 9 },
        client: { x: 40, y: 309 },
      }),
    );
    await act(() =>
      dispatch(byTestId("drag-knob"), "pointer", {
        phase: "down",
        location: { x: 1, y: 2 },
        client: { x: 61, y: 402 },
      }),
    );
    expect(
      seen.map((event) => {
        const pointer = event as PointerEvent;
        return [
          pointer.type,
          pointer.offsetX,
          pointer.offsetY,
          pointer.clientX,
          pointer.clientY,
          pointer.pageX,
        ];
      }),
    ).toEqual([
      ["click", 4, 8, 24, 108, 24],
      ["pointermove", 2, 9, 40, 309, 40],
      ["pointerdown", 1, 2, 61, 402, 61],
    ]);
  });

  it("leave a native component's own hover event as a CustomEvent", async () => {
    unmount?.();
    reset();
    unmount = mountComponent(NativeHover);
    flushSync();
    await settle();
    expect(byTestId("probe")?.attributes.get("listens")).toEqual(["hover"]);
    await act(() => dispatch(byTestId("probe"), "hover", { phase: "enter" }));
    expect(
      seen.map((event) => [event.type, (event as CustomEvent<unknown>).detail]),
    ).toEqual([["hover", { phase: "enter" }]]);
  });

  it("turn the host's pointer reports into pointer events, from touch-down to cancel", async () => {
    expect(byTestId("drag-card")?.attributes.get("listens")).toEqual([
      "pointer",
    ]);
    expect(byTestId("drag-knob")?.attributes.get("listens")).toEqual([
      "hover",
      "pointer",
    ]);
    const knob = byTestId("drag-knob");
    const card = byTestId("drag-card");
    for (const [element, phase, x] of [
      [knob, "down", 1],
      [knob, "move", 5],
      [knob, "up", 9],
      [card, "down", 3],
      [card, "cancel", 3],
    ] as const)
      await act(() =>
        dispatch(element, "pointer", { phase, location: { x, y: 2 } }),
      );
    expect(
      seen.map((event) => {
        const pointer = event as PointerEvent;
        return [
          pointer.type,
          (event.target as HTMLElement | null)?.getAttribute("testid"),
          pointer.offsetX,
          pointer.buttons,
          pointer.pointerType,
        ];
      }),
    ).toEqual([
      ["pointerdown", "drag-knob", 1, 1, "touch"],
      ["pointermove", "drag-knob", 5, 1, "touch"],
      ["pointerup", "drag-knob", 9, 0, "touch"],
      ["pointerdown", "drag-card", 3, 1, "touch"],
      ["pointercancel", "drag-card", 3, 0, "touch"],
    ]);
  });

  it("collect a drag's data from ondragstart and hand it to ondrop", async () => {
    dropped.length = 0;
    const source = byTestId("drag-source");
    expect(source?.attributes.get("draggable")).toBe("true");
    expect(source?.attributes.get("listens")).toEqual(["dragstart"]);
    expect(byTestId("drop-zone")?.attributes.get("listens")).toEqual([
      "drop",
      "droptargetchange",
    ]);
    expect(
      JSON.parse(globalThis.__svelteDragStart(source?.id ?? 0) ?? "null"),
    ).toEqual({ "text/plain": "Apple", "application/json": '{"id":1}' });
    await act(() => dispatch(byTestId("drop-zone"), "droptargetchange", true));
    await act(() =>
      dispatch(byTestId("drop-zone"), "drop", {
        items: [{ "text/plain": "Apple" }, { "text/plain": "Pear" }],
        location: { x: 6, y: 7 },
      }),
    );
    await act(() => dispatch(byTestId("drop-zone"), "droptargetchange", false));
    expect(
      seen.map((event) => [event.type, (event as DragEvent).offsetX]),
    ).toEqual([
      ["dragenter", 0],
      ["dragover", 0],
      ["drop", 6],
      ["dragleave", 0],
    ]);
    expect(dropped).toEqual(["Apple", "2"]);
  });

  it("keep a span's bounds from its latest tap for getClientRects()", async () => {
    const rects = [
      { x: 10, y: 20, width: 30, height: 16 },
      { x: 0, y: 40, width: 12, height: 16 },
    ];
    await act(() =>
      dispatch(byTestId("word"), "tap", {
        x: 1,
        y: 2,
        rect: { x: 0, y: 20, width: 40, height: 36 },
        rects,
      }),
    );
    const word = seen[0]?.target as HTMLElement | null;
    expect(
      [...(word?.getClientRects() ?? [])].map((rect) => rect.width),
    ).toEqual([30, 12]);
    const bounds = word?.getBoundingClientRect();
    expect([bounds?.x, bounds?.y, bounds?.width, bounds?.height]).toEqual([
      0, 20, 40, 36,
    ]);
  });

  it("are CustomEvents whose detail is the value the host sends", async () => {
    const sent: Array<[string, string, unknown]> = [
      ["stack", "pop", 1],
      ["scroller", "scroll", { x: 0, y: 120, width: 390, height: 600 }],
      ["glass", "resize", { width: 200, height: 40 }],
    ];
    for (const [id, type, payload] of sent)
      await act(() => dispatch(byTestId(id), type, payload));
    expect(
      seen.map((event) => ({
        type: event.type,
        detail: (event as CustomEvent<unknown>).detail,
        target: (event.target as HTMLElement | null)?.getAttribute("testid"),
        bubbles: event.bubbles,
      })),
    ).toEqual(
      sent.map(([id, type, payload]) => ({
        type,
        detail: payload,
        target: id,
        bubbles: false,
      })),
    );
    expect(seen.every((event) => event instanceof CustomEventShim)).toBe(true);
  });

  it("reach the elements around a sn- element only while capturing", async () => {
    unmount?.();
    reset();
    unmount = mountComponent(SnEventPaths);
    flushSync();
    await settle();
    const sent: Array<[string, string, unknown]> = [
      ["sn-link", "click", null],
      ["sn-search", "input", "ab"],
      ["sn-search", "submit", null],
      ["sn-date-picker", "change", "2026-03-15"],
      ["sn-tabs", "selectionchange", "second"],
      ["sn-split", "visibilitychange", "all"],
    ];
    for (const [name, type, payload] of sent)
      await act(() => dispatch(find(name), type, payload));
    expect(events).toEqual(
      sent.flatMap(([, type]) => [`capture ${type} false`, `handler ${type}`]),
    );
  });

  it("asks the host for focus from controls inside an element with onfocusin", async () => {
    expect(byTestId("plain")?.attributes.get("listens")).toEqual([
      "blur",
      "focus",
    ]);
    await act(() => dispatch(byTestId("plain"), "focus", null));
    expect(
      seen.map((event) => [
        event.type,
        (event.target as HTMLElement | null)?.getAttribute("testid"),
      ]),
    ).toEqual([["focusin", "plain"]]);
  });

  it("asks the host for focus from a control with its own onfocusin", async () => {
    expect(byTestId("own")?.attributes.get("listens")).toEqual([
      "blur",
      "focus",
    ]);
    await act(() => dispatch(byTestId("own"), "focus", null));
    expect(seen.map((event) => event.type)).toEqual(["focusin"]);
  });

  it("follows a link from click() unless a listener cancels it", async () => {
    const link = await handleOf("link");
    const kept = await handleOf("kept");
    link.click();
    kept.click();
    link.dispatchEvent(new PointerEventShim("click", { bubbles: true }));
    expect(opened).toEqual(["https://example.com", "https://example.com"]);
    expect(link.getAttribute("listens")).toBeNull();
  });

  it("refuses to dispatch an event that is being dispatched", async () => {
    const link = await handleOf("link");
    const event = new EventShim("ping");
    const errors: Array<unknown> = [];
    link.addEventListener("ping", () => {
      try {
        link.dispatchEvent(event);
      } catch (error) {
        errors.push(error);
      }
    });
    link.dispatchEvent(event);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(DOMExceptionShim);
    expect((errors[0] as DOMException).name).toBe("InvalidStateError");
  });
});

function domMembers(): Map<string, Set<string>> {
  const file = createRequire(import.meta.url).resolve(
    "typescript/lib/lib.dom.d.ts",
  );
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );
  const declarations = new Map<string, Array<ts.InterfaceDeclaration>>();
  ts.forEachChild(source, (node) => {
    if (!ts.isInterfaceDeclaration(node)) return;
    declarations.set(node.name.text, [
      ...(declarations.get(node.name.text) ?? []),
      node,
    ]);
  });
  const membersOf = (name: string): Set<string> => {
    const found = new Set<string>();
    const named = declarations.get(name) ?? [];
    for (const declaration of named) {
      for (const member of declaration.members)
        if (member.name != null) found.add(member.name.getText(source));
      const clauses = declaration.heritageClauses ?? [];
      const parents = clauses.flatMap((clause) => [...clause.types]);
      for (const parent of parents) {
        const inherited = membersOf(parent.expression.getText(source));
        for (const member of inherited) found.add(member);
      }
    }
    return found;
  };
  return new Map(
    [
      "Event",
      "UIEvent",
      "MouseEvent",
      "PointerEvent",
      "KeyboardEvent",
      "FocusEvent",
      "InputEvent",
      "SubmitEvent",
      "CustomEvent",
      "ToggleEvent",
    ].map((name) => [name, membersOf(name)]),
  );
}

const legacyInitializers = new Set([
  "initCustomEvent",
  "initKeyboardEvent",
  "initMouseEvent",
  "initUIEvent",
]);

describe("event objects", () => {
  it("have every member that the DOM's event types declare", () => {
    const shims: Record<string, new (type: string) => EventShim> = {
      Event: EventShim,
      UIEvent: UIEventShim,
      MouseEvent: MouseEventShim,
      PointerEvent: PointerEventShim,
      KeyboardEvent: KeyboardEventShim,
      FocusEvent: FocusEventShim,
      InputEvent: InputEventShim,
      SubmitEvent: SubmitEventShim,
      CustomEvent: CustomEventShim,
      ToggleEvent: ToggleEventShim,
    };
    const missing = [...domMembers()].flatMap(([name, members]) => {
      const Shim = shims[name];
      if (Shim == null) return name;
      const event = new Shim("test");
      return [...members]
        .filter((member) => !legacyInitializers.has(member))
        .filter((member) => !Reflect.has(event, member))
        .map((member) => `${name}.${member}`);
    });
    expect(missing).toEqual([]);
  });

  it("report legacy key codes", () => {
    const enter = new KeyboardEventShim("keydown", { key: "Enter" });
    const letter = new KeyboardEventShim("keypress", { key: "a" });
    expect([enter.keyCode, enter.which, letter.charCode]).toEqual([13, 13, 97]);
  });
});

function control(name: string): HTMLInputElement {
  const found = controls[name];
  if (found == null) throw new Error(`no control ${name}`);
  return found as HTMLInputElement;
}

describe("click() activation", () => {
  beforeEach(async () => {
    unmount?.();
    activated.length = 0;
    unmount = mountComponent(Activation);
    flushSync();
    await settle();
  });

  it("toggles a checkbox and fires click, input, and change in order", async () => {
    const box = control("agree");
    await act(() => box.click());
    expect(activated).toEqual(["click true", "input true", "change true"]);
    expect(box.checked).toBe(true);
    await act(() => box.click());
    expect(box.checked).toBe(false);
  });

  it("checks a radio and unchecks the rest of its group", async () => {
    await act(() => control("medium").click());
    expect(activated).toEqual(["click medium", "change m"]);
    expect(control("medium").checked).toBe(true);
    expect(control("small").checked).toBe(false);
    await act(() => control("medium").click());
    expect(activated).toEqual(["click medium", "change m", "click medium"]);
  });

  it("restores a checkbox when a click listener cancels it", async () => {
    await act(() => control("vetoed").click());
    expect(activated).toEqual(["click vetoed"]);
    expect(control("vetoed").checked).toBe(false);
  });

  it("submits and resets the form from its buttons unless canceled", async () => {
    await act(() => control("send").click());
    await act(() => control("clear").click());
    activated.push("keep");
    await act(() => control("clear").click());
    expect(activated).toEqual([
      "submit send",
      "click clear",
      "reset",
      "keep",
      "click clear",
    ]);
  });
});

function facade(node: { id: number } | undefined): HTMLInputElement {
  const handle = facadeOf(node?.id ?? -1);
  if (handle == null) throw new Error("no element");
  return handle as HTMLInputElement;
}

function picked(): Array<FileShim> {
  const contents = ["a,b", "hi"];
  installFileHost({
    read: (token, start, end) =>
      new TextEncoder().encode(contents[token]?.slice(start, end) ?? ""),
    retain: () => {},
    release: () => {},
    store: () => -1,
    objectURL: () => "",
    revoke: () => {},
  });
  return [
    nativeFile({
      token: 0,
      name: "Budget.csv",
      type: "text/csv",
      size: 3,
      lastModified: 0,
    }),
    nativeFile({
      token: 1,
      name: "Notes.txt",
      type: "text/plain",
      size: 2,
      lastModified: 0,
    }),
  ];
}

describe("a file input", () => {
  beforeEach(async () => {
    unmount?.();
    reset();
    events.length = 0;
    entries.length = 0;
    vi.stubGlobal("FormData", FormDataShim);
    unmount = mountComponent(FileInputs);
    flushSync();
    await settle();
  });

  it("hands the picked files to onchange as a FileList", async () => {
    const picker = facade(byTestId("picker"));
    expect(picker.files).toBeInstanceOf(FileListShim);
    expect(picker.files?.length).toBe(0);
    expect(picker.value).toBe("");
    await act(() => dispatch(byTestId("picker"), "change", picked()));
    expect(events).toEqual([
      String.raw`change C:\fakepath\Budget.csv Budget.csv,Notes.txt`,
    ]);
    expect(picker.files?.item(1)?.name).toBe("Notes.txt");
    expect(picker.files?.item(2)).toBeNull();
    expect([...(picker.files ?? [])].map((file) => file.name)).toEqual([
      "Budget.csv",
      "Notes.txt",
    ]);
    await act(() => dispatch(byTestId("picker"), "cancel"));
    expect(events.at(-1)).toBe("cancel");
  });

  it("keeps bind:files in sync and sends the names back to the host", async () => {
    await act(() => dispatch(byTestId("bound"), "change", picked()));
    expect(byTestId("bound-names")?.children[0]?.text).toBe(
      "Budget.csv,Notes.txt",
    );
    const files = byTestId("bound")?.attributes.get("files");
    expect(files).toEqual([
      { $blob: 0, type: "text/csv", name: "Budget.csv" },
      { $blob: 1, type: "text/plain", name: "Notes.txt" },
    ]);
  });

  it("submits each picked file, or an empty file when there is none", async () => {
    await act(() => dispatch(byTestId("picker"), "change", picked()));
    await act(() => dispatch(byTestId("uploads"), "submit", {}));
    expect(entries).toEqual([
      "upload=file:Budget.csv:3",
      "upload=file:Notes.txt:2",
      "bound=file::0",
    ]);
  });

  it("opens the picker from click() and showPicker() unless it's disabled", async () => {
    invocations.length = 0;
    await act(() => facade(byTestId("picker")).click());
    await act(() => facade(byTestId("bound")).showPicker());
    await act(() => facade(byTestId("disabled")).click());
    await act(() => facade(byTestId("disabled")).showPicker());
    expect(invocations.map(({ id, method }) => [id, method])).toEqual([
      [byTestId("picker")?.id, "showPicker"],
      [byTestId("bound")?.id, "showPicker"],
    ]);
  });
});
