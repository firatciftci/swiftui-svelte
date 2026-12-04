import { compile } from "svelte/compiler";
import { resolveConfig } from "vite";
import { describe, expect, it } from "vitest";
import { svelteNativeWebPreprocess } from "../src/dom/preprocess.ts";
import { svelteNativeWeb } from "../src/dom/vite.ts";
import { svelteNative } from "../src/vite.ts";

const preprocessor = svelteNativeWebPreprocess();

async function transform(content: string): Promise<string | undefined> {
  const processed = await preprocessor.markup?.({
    content,
    filename: "Test.svelte",
  });
  return processed?.code;
}

describe("the web preprocess", () => {
  it("leaves HTML elements alone", async () => {
    expect(
      await transform('<div><input type="text" /><a href="/one">One</a></div>'),
    ).toBeUndefined();
  });

  it("turns native elements into imported components that compile", async () => {
    const code = await transform(
      '<script lang="ts">\n  const title = "Inbox";\n</script>\n<sn-screen {title}><vstack spacing={8}><hstack><sn-label>Inbox</sn-label></hstack></vstack></sn-screen>',
    );
    expect(code).toContain("import SvelteNative_SnScreen from");
    expect(code).toContain("<SvelteNative_SnScreen {title}>");
    expect(code).toContain("<SvelteNative_SnVStack spacing={8}>");
    expect(code).toContain(
      "<SvelteNative_SnLabel>Inbox</SvelteNative_SnLabel>",
    );
    for (const generate of ["server", "client"] as const)
      expect(() => compile(code ?? "", { generate })).not.toThrow();
  });

  it("adds a script when the component has none", async () => {
    const code = await transform("<vstack><p>One</p></vstack>");
    expect(code).toMatch(/^<script>\nimport SvelteNative_SnVStack from /);
    expect(() => compile(code ?? "", { generate: "server" })).not.toThrow();
  });

  it("hoists a label's icon into a snippet", async () => {
    const code = await transform(
      '<sn-label title="Unread"><sn-icon><span>●</span></sn-icon></sn-label>',
    );
    expect(code).toContain(
      '<SvelteNative_SnLabel title="Unread">{#snippet sn_icon()}<span>●</span>{/snippet}</SvelteNative_SnLabel>',
    );
    expect(() => compile(code ?? "", { generate: "client" })).not.toThrow();
  });

  it("hoists a label's named icon into a snippet as it is", async () => {
    const code = await transform(
      '<sn-label title="Inbox"><sn-icon name="lucide:inbox" /></sn-label>',
    );
    expect(code).toContain("{#snippet sn_icon()}");
    expect(code).toContain('name="lucide:inbox"');
    expect(() => compile(code ?? "", { generate: "client" })).not.toThrow();
  });

  it("wraps each row of a list or section in a list item", async () => {
    const code = await transform(
      '<script>let items = [];</script><sn-list><sn-section footer="Two"><header><b>Mail</b></header>{#each items as item (item)}<a href="/{item}">{item}</a>{/each}</sn-section><sn-search></sn-search>{#if items.length === 0}<sn-empty />{/if}</sn-list>',
    );
    expect(code).toContain(
      '<SvelteNative_SnSection footer="Two">{#snippet sn_header()}<b>Mail</b>{/snippet}{#each items as item (item)}<li class="sn-row"><a href="/{item}">{item}</a></li>{/each}</SvelteNative_SnSection>',
    );
    expect(code).toContain(
      '<SvelteNative_SnList><li class="sn-row"><SvelteNative_SnSection',
    );
    expect(code).toContain(
      '</SvelteNative_SnSection></li><SvelteNative_SnSearch></SvelteNative_SnSearch>{#if items.length === 0}<li class="sn-row"><SvelteNative_SnEmpty /></li>{/if}',
    );
    expect(() => compile(code ?? "", { generate: "client" })).not.toThrow();
  });

  it("hoists a menu's label into a snippet", async () => {
    const code = await transform(
      "<sn-menu><label><b>Sort</b></label><button>Newest</button></sn-menu>",
    );
    expect(code).toContain(
      "<SvelteNative_SnMenu>{#snippet sn_label()}<b>Sort</b>{/snippet}<button>Newest</button></SvelteNative_SnMenu>",
    );
  });

  it("turns a context menu into its web version", async () => {
    const code = await transform(
      '<hstack><p>Row</p><sn-context-menu><button>Open</button><vstack slot="preview"><p>Big</p></vstack></sn-context-menu></hstack>',
    );
    expect(code).toContain("<SvelteNative_SnContextMenu><button>Open</button>");
    expect(() => compile(code ?? "", { generate: "client" })).not.toThrow();
  });

  it("leaves the accessibility actions out of the page", async () => {
    const code = await transform(
      "<hstack><p>Row</p><sn-actions><button>Archive</button></sn-actions></hstack>",
    );
    expect(code).toContain(
      "<SvelteNative_SnActions><button>Archive</button></SvelteNative_SnActions>",
    );
    expect(() => compile(code ?? "", { generate: "client" })).not.toThrow();
  });

  it("passes native elements without a web version through", async () => {
    const code = await transform("<sn-gauge value={1}><p>One</p></sn-gauge>");
    expect(code).toContain("<SvelteNative_Passthrough value={1}><p>One</p>");
  });

  it("renames testid on HTML elements", async () => {
    expect(await transform('<button testid="save">Save</button>')).toBe(
      '<button data-testid="save">Save</button>',
    );
  });
});

describe("svelteNativeWeb()", () => {
  it("stops the build when svelteNative() is also configured", async () => {
    await expect(
      resolveConfig(
        {
          configFile: false,
          root: "test/dom",
          plugins: [
            svelteNativeWeb(),
            svelteNative({ outFile: "build/dom-conflict.js" }),
          ],
        },
        "build",
      ),
    ).rejects.toThrow("remove svelteNative() from this config");
  }, 60_000);
});
