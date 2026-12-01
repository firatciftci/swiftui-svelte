import type { Case } from "./suite.ts";
import { equal, ok, rejects } from "./assert.ts";

export const navigatorCases: Array<Case> = [
  {
    name: "navigator.clipboard writes and reads text",
    run: async (web) => {
      const clipboard = web.navigator.clipboard!;
      const saved = await clipboard.readText();
      try {
        await clipboard.writeText("Svelte Native ✓");
        equal(await clipboard.readText(), "Svelte Native ✓");
        await clipboard.writeText("");
        equal(await clipboard.readText(), "");
      } finally {
        await clipboard.writeText(saved);
      }
    },
  },
  {
    name: "navigator.canShare and navigator.share check what they share",
    run: async (web) => {
      const { navigator } = web;
      const file = new web.File(["x"], "x.txt");
      equal(navigator.canShare!(), false);
      equal(navigator.canShare!({}), false);
      ok(navigator.canShare!({ text: "Hello" }), "text can be shared");
      ok(navigator.canShare!({ title: "Hello" }), "a title can be shared");
      ok(
        navigator.canShare!({ url: "https://svelte.dev" }),
        "a URL can be shared",
      );
      equal(navigator.canShare!({ url: "https://[bad" }), false);
      equal(navigator.canShare!({ text: "Hello", files: [file] }), false);
      await rejects(navigator.share!({}), "TypeError");
      await rejects(navigator.share!({ url: "https://[bad" }), "TypeError");
      await rejects(
        navigator.share!({ text: "Hello", files: [file] }),
        "TypeError",
      );
    },
  },
];
