const dom = "There's no DOM in a Svelte Native app.";
const alert = "Use an alert element instead.";
const windowSize =
  "Use env.viewportWidth and env.viewportHeight from @sveltenative/swiftui/env instead.";
const globalObjects = ["window", "globalThis"];
const domEvents = String.raw`/^(?:key(?:down|up|press)|(?:dbl)?click|contextmenu|mouse\w+|pointer\w+|touch\w+|wheel|scroll(?:end)?|focus(?:in|out)?|blur|drag\w*|drop|copy|cut|paste|selectionchange|load|DOMContentLoaded|beforeunload|unload|page(?:hide|show)|visibilitychange|popstate|hashchange|orientationchange)$/`;
const listener = `:matches([callee.name='addEventListener'], [callee.object.name=/^(?:window|globalThis)$/][callee.property.name='addEventListener'])`;

const workers = "There are no web workers in a Svelte Native app.";
const channels =
  "There's one JavaScript context in a Svelte Native app. Call functions or use an EventTarget instead.";
const compression = "Use a JavaScript package such as fflate instead.";

const unavailable = {
  document: `${dom} Use bind:this to get a handle to an element.`,
  Element: dom,
  HTMLElement: dom,
  Node: dom,
  MutationObserver: dom,
  getComputedStyle: "There's no CSS in a Svelte Native app.",
  ResizeObserver: "Use onresize on the element instead.",
  IntersectionObserver: "Use onappear and ondisappear instead.",
  XMLHttpRequest: "Use fetch instead.",
  history: "Use an sn-stack with its onpop event instead.",
  location:
    "Use links.open from @sveltenative/swiftui/native to open a URL, and onOpenURL from @sveltenative/swiftui/app to handle one.",
  alert,
  confirm: alert,
  prompt: "Use an alert element with an input instead.",
  Worker: workers,
  SharedWorker: workers,
  MessageChannel: channels,
  MessagePort: channels,
  BroadcastChannel: channels,
  CompressionStream: compression,
  DecompressionStream: compression,
  Temporal: "Use Date and Intl, or a Temporal polyfill, instead.",
  PerformanceObserver:
    "Use performance.now(), performance.mark(), and performance.measure() instead.",
} satisfies Record<string, string>;

const windowProperties: Record<string, string> = {
  document: unavailable.document,
  location: unavailable.location,
  history: unavailable.history,
  innerWidth: windowSize,
  innerHeight: windowSize,
  outerWidth: windowSize,
  outerHeight: windowSize,
  open: "Use links.open from @sveltenative/swiftui/native to open a URL.",
};

const html = `${dom} Use <p markdown> for formatted text.`;

const navigatorProperties: Record<string, string> = {
  vibrate: "Use haptics from @sveltenative/swiftui/native instead.",
  geolocation:
    "There's no location API built in. Call Core Location from a native module, made with nativeModule() from @sveltenative/swiftui/native.",
  mediaDevices:
    "There's no camera or microphone API built in. Call AVFoundation from a native module, made with nativeModule() from @sveltenative/swiftui/native.",
  serviceWorker: "There are no service workers in a Svelte Native app.",
  sendBeacon: "Use fetch instead.",
};

const style =
  "There's no CSS in a Svelte Native app. Set modifier attributes on the element, such as background or padding, instead.";

function restricted(
  object: string | undefined,
  properties: Record<string, string>,
): Array<Record<string, string>> {
  return Object.entries(properties).map(([property, message]) => ({
    ...(object != null && { object }),
    property,
    message,
  }));
}

export const svelteNative: Array<{
  name: string;
  rules: Record<string, ["error", ...Array<Record<string, string>>]>;
}> = [
  {
    name: "@sveltenative/swiftui/globals",
    rules: {
      "no-restricted-globals": [
        "error",
        ...Object.entries(unavailable).map(([name, message]) => ({
          name,
          message,
        })),
      ],
      "no-restricted-properties": [
        "error",
        ...globalObjects.flatMap((object) =>
          restricted(object, windowProperties),
        ),
        ...restricted("navigator", navigatorProperties),
        ...restricted(undefined, {
          innerHTML: html,
          outerHTML: html,
          insertAdjacentHTML: html,
        }),
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "AssignmentExpression > MemberExpression.left[object.property.name='style']",
          message: style,
        },
        {
          selector:
            "CallExpression > MemberExpression.callee[object.property.name='style'][property.name=/^(?:setProperty|removeProperty)$/]",
          message: style,
        },
        {
          selector: `CallExpression${listener}[arguments.0.value='resize']`,
          message: windowSize,
        },
        {
          selector: `CallExpression${listener}[arguments.0.value=${domEvents}]`,
          message:
            "There are no DOM events in a Svelte Native app. Use handlers on elements, or the listeners in @sveltenative/swiftui/app, instead.",
        },
      ],
    },
  },
];
