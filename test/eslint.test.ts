import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { swiftuiSvelte } from "swiftui-svelte/eslint";

describe("the ESLint preset", () => {
  it("flags browser globals that a native app doesn't have", async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: [
        ...swiftuiSvelte,
        {
          languageOptions: {
            globals: { document: "readonly", fetch: "readonly" },
          },
        },
      ],
    });
    const [result] = await eslint.lintText(
      "document.title = 'Inbox';\nawait fetch('/inbox');\n",
      { filePath: "app.js" },
    );
    expect(
      result?.messages.map(({ line, message }) => ({ line, message })),
    ).toEqual([
      {
        line: 1,
        message:
          "Unexpected use of 'document'. There's no DOM in a swiftui-svelte app. Use ref() for element refs.",
      },
    ]);
  });

  it("flags DOM properties, HTML, styles, DOM events, and missing navigator APIs", async () => {
    const eslint = new ESLint({
      overrideConfigFile: true,
      overrideConfig: [
        ...swiftuiSvelte,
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
      "",
    ].join("\n");
    const [result] = await eslint.lintText(source, { filePath: "app.js" });
    expect(
      result?.messages.map(({ line, message }) => ({ line, message })),
    ).toEqual([
      {
        line: 1,
        message:
          "'window.document' is restricted from being used. There's no DOM in a swiftui-svelte app. Use ref() for element refs.",
      },
      {
        line: 2,
        message:
          "'globalThis.location' is restricted from being used. Use links.open from swiftui-svelte/native to open a URL, and onOpenURL from swiftui-svelte/app to handle one.",
      },
      {
        line: 3,
        message:
          "'window.innerWidth' is restricted from being used. Use env.viewportWidth and env.viewportHeight from swiftui-svelte/env instead.",
      },
      {
        line: 4,
        message:
          "'innerHTML' is restricted from being used. There's no DOM in a swiftui-svelte app. Use <txt markdown> for formatted text.",
      },
      {
        line: 5,
        message:
          "There's no CSS in a swiftui-svelte app. Set modifier attributes on the element, such as background or padding, instead.",
      },
      {
        line: 6,
        message:
          "There's no CSS in a swiftui-svelte app. Set modifier attributes on the element, such as background or padding, instead.",
      },
      {
        line: 7,
        message:
          "Use env.viewportWidth and env.viewportHeight from swiftui-svelte/env instead.",
      },
      {
        line: 8,
        message:
          "There are no DOM events in a swiftui-svelte app. Use handlers on elements, or the listeners in swiftui-svelte/app, instead.",
      },
      {
        line: 9,
        message:
          "'navigator.clipboard' is restricted from being used. Use clipboard from swiftui-svelte/native instead.",
      },
      {
        line: 10,
        message:
          "'navigator.geolocation' is restricted from being used. There's no location API built in. Call Core Location from a native module, made with nativeModule() from swiftui-svelte/native.",
      },
      {
        line: 11,
        message:
          "'window.open' is restricted from being used. Use links.open from swiftui-svelte/native to open a URL.",
      },
    ]);
  });
});
