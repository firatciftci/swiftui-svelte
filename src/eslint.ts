const dom = "There's no DOM in a swiftui-svelte app.";
const alert = "Use an alert element instead.";
const windowSize =
  "Use env.viewportWidth and env.viewportHeight from swiftui-svelte/env instead.";
const globalObjects = ["window", "globalThis"];
const domEvents = String.raw`/^(?:key(?:down|up|press)|(?:dbl)?click|contextmenu|mouse\w+|pointer\w+|touch\w+|wheel|scroll(?:end)?|focus(?:in|out)?|blur|drag\w*|drop|copy|cut|paste|selectionchange|load|DOMContentLoaded|beforeunload|unload|page(?:hide|show)|visibilitychange|popstate|hashchange|orientationchange)$/`;
const listener = `:matches([callee.name='addEventListener'], [callee.object.name=/^(?:window|globalThis)$/][callee.property.name='addEventListener'])`;

const unavailable = {
  document: `${dom} Use ref() for element refs.`,
  Element: dom,
  HTMLElement: dom,
  Node: dom,
  MutationObserver: dom,
  getComputedStyle: "There's no CSS in a swiftui-svelte app.",
  ResizeObserver: "Use onresize on the element instead.",
  IntersectionObserver: "Use onappear and ondisappear instead.",
  XMLHttpRequest: "Use fetch instead.",
  indexedDB: "Use localStorage, or files from swiftui-svelte/native, instead.",
  history: "Use a navstack and its onpop event instead.",
  location:
    "Use links.open from swiftui-svelte/native to open a URL, and onOpenURL from swiftui-svelte/app to handle one.",
  alert,
  confirm: alert,
  prompt: "Use an alert element with a textfield instead.",
  Worker: "There are no web workers in a swiftui-svelte app.",
} satisfies Record<string, string>;

const windowProperties: Record<string, string> = {
  document: unavailable.document,
  location: unavailable.location,
  history: unavailable.history,
  innerWidth: windowSize,
  innerHeight: windowSize,
  outerWidth: windowSize,
  outerHeight: windowSize,
  open: "Use links.open from swiftui-svelte/native to open a URL.",
};

const html = `${dom} Use <txt markdown> for formatted text.`;

const navigatorProperties: Record<string, string> = {
  clipboard: "Use clipboard from swiftui-svelte/native instead.",
  share: "Use share() from swiftui-svelte/native instead.",
  vibrate: "Use haptics from swiftui-svelte/native instead.",
  geolocation:
    "There's no location API built in. Call Core Location from a native module, made with nativeModule() from swiftui-svelte/native.",
  mediaDevices:
    "There's no camera or microphone API built in. Call AVFoundation from a native module, made with nativeModule() from swiftui-svelte/native.",
  serviceWorker: "There are no service workers in a swiftui-svelte app.",
  sendBeacon: "Use fetch instead.",
};

const style =
  "There's no CSS in a swiftui-svelte app. Set modifier attributes on the element, such as background or padding, instead.";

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

export const swiftuiSvelte: Array<{
  name: string;
  rules: Record<string, ["error", ...Array<Record<string, string>>]>;
}> = [
  {
    name: "swiftui-svelte/globals",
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
            "There are no DOM events in a swiftui-svelte app. Use handlers on elements, or the listeners in swiftui-svelte/app, instead.",
        },
      ],
    },
  },
];
