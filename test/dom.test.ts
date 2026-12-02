import { compile } from "svelte/compiler";
import { describe, expect, it } from "vitest";
import { iconSets, resolveIcon } from "../src/dom/icons.ts";
import { svelteNativeWebPreprocess } from "../src/dom/preprocess.ts";
import { sfSymbols } from "../src/dom/sf-symbols.ts";

const preprocessor = svelteNativeWebPreprocess();

async function transform(content: string): Promise<string | undefined> {
  const processed = await preprocessor.markup?.({
    content,
    filename: "Test.svelte",
  });
  return processed?.code;
}

describe("the web preprocess", () => {
  it("leaves files without native elements alone", async () => {
    expect(await transform("<p>Hello</p>")).toBeUndefined();
  });

  it("turns native elements into imported components", async () => {
    const code = await transform(
      '<script lang="ts">\n  const title = "Inbox";\n</script>\n<sn-screen {title}><sn-list><a href="/one">One</a></sn-list></sn-screen>',
    );
    expect(code).toContain("import SvelteNative_SnScreen from");
    expect(code).toContain("<SvelteNative_SnScreen {title}>");
    expect(code).toContain("</SvelteNative_SnList>");
    expect(code).toContain('<li class="sn-row"><a href="/one">One</a></li>');
    expect(() => compile(code ?? "", { generate: "server" })).not.toThrow();
  });

  it("hoists slot wrappers into snippets", async () => {
    const code = await transform(
      "<sn-section><header>Recent</header><p>Row</p><footer>Done</footer></sn-section>",
    );
    expect(code).toContain(
      "{#snippet sn_header()}Recent{/snippet}{#snippet sn_footer()}Done{/snippet}",
    );
    expect(code).toContain('<li class="sn-row"><p>Row</p></li>');
    expect(code).not.toContain("<header>");
    expect(() => compile(code ?? "", { generate: "client" })).not.toThrow();
  });

  it("wraps rows inside blocks and skips non-row elements", async () => {
    const code = await transform(
      "<sn-list>{#each [1, 2] as item (item)}<span>{item}</span>{/each}<sn-toolbar></sn-toolbar></sn-list>",
    );
    expect(code).toContain('<li class="sn-row"><span>{item}</span></li>');
    expect(code).not.toContain('<li class="sn-row"><SvelteNative_SnToolbar');
  });

  it("passes unknown native elements through", async () => {
    const code = await transform("<sn-gauge value={1}></sn-gauge>");
    expect(code).toContain("<SvelteNative_Passthrough value={1}>");
  });

  it("renames testid on plain elements", async () => {
    const code = await transform('<button testid="save">Save</button>');
    expect(code).toBe('<button data-testid="save">Save</button>');
  });
});

describe("icons", () => {
  const sets = iconSets(process.cwd());

  it("resolves every SF Symbol mapping in Lucide", () => {
    const missing = Object.keys(sfSymbols).filter(
      (name) => resolveIcon(name, sets) == null,
    );
    expect(missing).toEqual([]);
  });

  it("resolves fill variants, prefixed names, and aliases", () => {
    expect(resolveIcon("star.fill", sets)).toEqual(resolveIcon("star", sets));
    expect(resolveIcon("sf:star", sets)).toEqual(
      resolveIcon("lucide:star", sets),
    );
    expect(
      resolveIcon("favorite", sets, { aliases: { favorite: "heart" } }),
    ).toEqual(resolveIcon("lucide:heart", sets));
  });

  it("returns null for names it can't find", () => {
    expect(resolveIcon("sf:not.a.symbol", sets)).toBeNull();
    expect(resolveIcon("not-an-icon-name", sets)).toBeNull();
    expect(resolveIcon("nope:star", sets)).toBeNull();
  });
});
