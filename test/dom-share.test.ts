import { describe, expect, it } from "vitest";
import { copiedText, shareData, sharedItems } from "../src/dom/share.ts";

describe("web share items", () => {
  it("shares only web, mail, and phone links as links and drops script URLs", () => {
    const shared = sharedItems([
      "https://svelte.dev",
      " JavaScript:alert(1)",
      "java\nscript:alert(1)",
      "vbscript:msgbox(1)",
      "data:text/html,<script>alert(1)</script>",
      "mailto:ada@example.com",
      "Re: lunch",
      "",
      42,
    ]);
    expect(shared.links).toEqual([
      "https://svelte.dev/",
      "mailto:ada@example.com",
    ]);
    expect(shared.texts).toEqual(["Re: lunch"]);
    expect(copiedText(shared)).toBe("https://svelte.dev/");
    expect(shareData(shared, "Lunch", "Hi", false)).toEqual({
      title: "Lunch",
      url: "https://svelte.dev/",
      text: "Hi\nRe: lunch\nmailto:ada@example.com",
    });
  });

  it("drops script URLs that the URL parser rejects", () => {
    const shared = sharedItems([
      "javascript://[/%0aalert(1)",
      "\0 javascript://a b/%0aalert(1)",
      "vbscript://[x",
      "data://[x/<script>alert(1)</script>",
      "Hello",
    ]);
    expect(shared).toEqual({ links: [], texts: ["Hello"], files: [] });
  });

  it("copies nothing when only a script URL is left", () => {
    expect(copiedText(sharedItems("javascript:alert(1)"))).toBeNull();
  });
});
