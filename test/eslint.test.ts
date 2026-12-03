import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { svelteNative } from "@sveltenative/swiftui/eslint";

describe("the ESLint preset", () => {
  it("flags browser globals that a native app doesn't have", async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: [
        ...svelteNative,
        {
          languageOptions: {
            globals: { document: "readonly", fetch: "readonly" },
          },
        },
      ],
    });
    const [result] = await eslint.lintText(
      [
        "document.title = 'Inbox';",
        "await fetch('/inbox');",
        "const channel = new MessageChannel();",
        "const gzip = new CompressionStream('gzip');",
        "const today = Temporal.Now.plainDateISO();",
        "new PerformanceObserver(update);",
        "",
      ].join("\n"),
      { filePath: "app.js" },
    );
    expect(
      result?.messages.map(({ line, message }) => ({ line, message })),
    ).toEqual([
      {
        line: 1,
        message:
          "Unexpected use of 'document'. There's no DOM in a Svelte Native app. Use bind:this to get a handle to an element.",
      },
      {
        line: 3,
        message:
          "Unexpected use of 'MessageChannel'. There's one JavaScript context in a Svelte Native app. Call functions or use an EventTarget instead.",
      },
      {
        line: 4,
        message:
          "Unexpected use of 'CompressionStream'. Use a JavaScript package such as fflate instead.",
      },
      {
        line: 5,
        message:
          "Unexpected use of 'Temporal'. Use Date and Intl, or a Temporal polyfill, instead.",
      },
      {
        line: 6,
        message:
          "Unexpected use of 'PerformanceObserver'. Use performance.now(), performance.mark(), and performance.measure() instead.",
      },
    ]);
  });

  it("flags DOM properties, HTML, styles, DOM events, and missing navigator APIs", async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: [
        ...svelteNative,
        {
          languageOptions: {
            globals: { window: "readonly", navigator: "readonly" },
          },
        },
      ],
    });
    const source = [
      "window.document.title = 'Inbox';",
      "globalThis.location.reload();",
      "const width = window.innerWidth;",
      "element.innerHTML = '<b>Hi</b>';",
      "element.style.color = 'red';",
      "element.style.setProperty('color', 'red');",
      "addEventListener('resize', update);",
      "window.addEventListener('keydown', update);",
      "await navigator.clipboard.writeText('Hi');",
      "navigator.geolocation.getCurrentPosition(update);",
      "window.open('https://example.com');",
      "addEventListener('online', update);",
      "const style = options.style;",
      "const language = navigator.language;",
      "await navigator.share({ text: 'Hi' });",
      "const request = indexedDB.open('app');",
      "",
    ].join("\n");
    const [result] = await eslint.lintText(source, { filePath: "app.js" });
    expect(
      result?.messages.map(({ line, message }) => ({ line, message })),
    ).toEqual([
      {
        line: 1,
        message:
          "'window.document' is restricted from being used. There's no DOM in a Svelte Native app. Use bind:this to get a handle to an element.",
      },
      {
        line: 2,
        message:
          "'globalThis.location' is restricted from being used. Use links.open from @sveltenative/swiftui/native to open a URL, and onOpenURL from @sveltenative/swiftui/app to handle one.",
      },
      {
        line: 3,
        message:
          "'window.innerWidth' is restricted from being used. Use env.viewportWidth and env.viewportHeight from @sveltenative/swiftui/env instead.",
      },
      {
        line: 4,
        message:
          "'innerHTML' is restricted from being used. There's no DOM in a Svelte Native app. Use <p markdown> for formatted text.",
      },
      {
        line: 5,
        message:
          "There's no CSS in a Svelte Native app. Set modifier attributes on the element, such as background or padding, instead.",
      },
      {
        line: 6,
        message:
          "There's no CSS in a Svelte Native app. Set modifier attributes on the element, such as background or padding, instead.",
      },
      {
        line: 7,
        message:
          "Use env.viewportWidth and env.viewportHeight from @sveltenative/swiftui/env instead.",
      },
      {
        line: 8,
        message:
          "There are no DOM events in a Svelte Native app. Use handlers on elements, or the listeners in @sveltenative/swiftui/app, instead.",
      },
      {
        line: 10,
        message:
          "'navigator.geolocation' is restricted from being used. There's no location API built in. Call Core Location from a native module, made with nativeModule() from @sveltenative/swiftui/native.",
      },
      {
        line: 11,
        message:
          "'window.open' is restricted from being used. Use links.open from @sveltenative/swiftui/native to open a URL.",
      },
    ]);
  });
});
