import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { IconsOptions, VectorIcon } from "../src/icons/types.ts";
import { builtInAliases } from "../src/icons/aliases.ts";
import {
  iconContext,
  iconProblems,
  iconRegistry,
  iconScanner,
  iconsModule,
  iconTypes,
  includedUses,
  resolveIcon,
  scanIconUses,
} from "../src/icons/resolve.ts";
import {
  folder,
  hugeicons,
  lucide,
  materialSymbols,
  sf,
} from "../src/icons/sets.ts";

const root = path.join(import.meta.dirname, "..");
const fixtures = path.join(import.meta.dirname, "icons", "fixtures");

const options: IconsOptions = {
  sets: [
    sf(),
    lucide(),
    hugeicons(),
    materialSymbols(),
    folder(path.join(fixtures, "app")),
  ],
  default: { ios: "sf", android: "material-symbols", web: "lucide" },
};

const context = iconContext(options);

function vectorOf(
  name: string,
  platform: "ios" | "android" | "web",
): VectorIcon {
  const resolved = resolveIcon(context, name, platform);
  if (resolved?.kind !== "vector") throw new Error(`${name} isn't a vector`);
  return resolved.icon;
}

describe("icon sets", () => {
  it("lucide draws strokes with its own width, caps, and joins", () => {
    const icon = lucide().resolve("heart");
    expect(icon).toMatchObject({
      kind: "vector",
      icon: { viewBox: [0, 0, 24, 24] },
    });
    const [shape] = vectorOf("lucide:heart", "web").shapes;
    expect(shape).toMatchObject({
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      lineCap: "round",
      lineJoin: "round",
    });
  });

  it("hugeicons resolves defs and use, and applies transforms", () => {
    const pokeball = vectorOf("hugeicons:pokeball", "web");
    expect(pokeball.shapes.length).toBeGreaterThan(2);
    const [ring] = pokeball.shapes;
    expect(ring?.strokeWidth).toBe(1.5);
    const xRay = vectorOf("hugeicons:x-ray", "web");
    expect(xRay.shapes[0]?.transform).toEqual([0, -1, -1, 0, 21, 22]);
  });

  it("material symbols fills its paths with the current color", () => {
    const [shape] = vectorOf("material-symbols:favorite", "android").shapes;
    expect(shape).toMatchObject({ fill: "currentColor", stroke: "none" });
  });

  it("every icon in the three Iconify sets parses", () => {
    const sets = [
      ["lucide", lucide()],
      ["hugeicons", hugeicons()],
      ["material-symbols", materialSymbols()],
    ] as const;
    const unresolved: Array<string> = [];
    for (const [directory, set] of sets) {
      const json: unknown = JSON.parse(
        readFileSync(
          path.join(
            root,
            "node_modules/@iconify-json",
            directory,
            "icons.json",
          ),
          "utf8",
        ),
      );
      if (
        json == null ||
        typeof json !== "object" ||
        !("icons" in json) ||
        json.icons == null ||
        typeof json.icons !== "object"
      )
        throw new Error(`${directory} isn't an Iconify set`);
      for (const name of Object.keys(json.icons))
        if (set.resolve(name)?.kind !== "vector")
          unresolved.push(`${directory}:${name}`);
    }
    expect(unresolved).toEqual([]);
  });

  it("folder sets read app SVGs and inherit the root styles", () => {
    const logo = vectorOf("app:logo", "web");
    expect(logo.viewBox).toEqual([0, 0, 16, 16]);
    expect(logo.shapes[0]).toMatchObject({
      d: "M2 8A6 6 0 1 0 14 8A6 6 0 1 0 2 8Z",
      fill: "none",
      stroke: "#ff0000",
      strokeWidth: 0.5,
    });
  });

  it("folder sets keep style attributes and fill and stroke opacity", () => {
    const [styled, rect, split, stroked] = vectorOf("app:styled", "web").shapes;
    expect(styled).toMatchObject({
      fill: "#00ff00",
      stroke: "#0000ff",
      strokeWidth: 2,
      opacity: 0.5,
    });
    expect(rect).toMatchObject({ fill: "#ff0000", opacity: 0.4 });
    expect(split).toMatchObject({
      fill: "#ff00ff",
      stroke: "none",
      opacity: 0.25,
    });
    expect(stroked).toMatchObject({
      fill: "none",
      stroke: "#00ffff",
      opacity: 0.75,
    });
  });

  it("sf symbols draw only on iOS", () => {
    expect(resolveIcon(context, "sf:heart.fill", "ios")).toEqual({
      kind: "symbol",
      name: "heart.fill",
    });
    expect(resolveIcon(context, "sf:pin.fill", "web")).toBeUndefined();
  });
});

describe("resolveIcon", () => {
  it("an alias resolves to each platform's default set", () => {
    expect(resolveIcon(context, "favorite", "ios")).toEqual({
      kind: "symbol",
      name: "heart.fill",
    });
    expect(resolveIcon(context, "favorite", "web")?.kind).toBe("vector");
    expect(resolveIcon(context, "favorite", "android")?.kind).toBe("vector");
  });

  it("an unprefixed name that isn't an alias uses the default set", () => {
    expect(resolveIcon(context, "trash", "ios")).toEqual({
      kind: "symbol",
      name: "trash",
    });
  });

  it("an unknown set or name doesn't resolve", () => {
    expect(resolveIcon(context, "fontawesome:heart", "web")).toBeUndefined();
    expect(resolveIcon(context, "lucide:not-an-icon", "web")).toBeUndefined();
  });

  it("config aliases extend the built-in table and can override it", () => {
    const custom = iconContext({
      ...options,
      aliases: {
        favorite: { lucide: "star" },
        brand: { sf: "star.fill", lucide: "star" },
      },
    });
    expect(resolveIcon(custom, "favorite", "ios")).toEqual({
      kind: "symbol",
      name: "heart.fill",
    });
    expect(resolveIcon(custom, "favorite", "web")).toEqual(
      resolveIcon(context, "lucide:star", "web"),
    );
    expect(resolveIcon(custom, "brand", "ios")).toEqual({
      kind: "symbol",
      name: "star.fill",
    });
    expect(builtInAliases.favorite?.sf).toBe("heart.fill");
  });
});

describe("app aliases that share an sf name with a built-in", () => {
  const custom = iconContext({
    ...options,
    aliases: {
      brand: {
        sf: "heart.fill",
        lucide: "star",
        "material-symbols": "star-rounded",
      },
    },
  });

  it("win over the built-in on every platform", () => {
    expect(resolveIcon(custom, "brand", "ios")).toEqual({
      kind: "symbol",
      name: "heart.fill",
    });
    expect(resolveIcon(custom, "sf:heart.fill", "web")).toEqual(
      resolveIcon(context, "lucide:star", "web"),
    );
    expect(resolveIcon(custom, "sf:heart.fill", "android")).toEqual(
      resolveIcon(context, "material-symbols:star-rounded", "android"),
    );
    expect(resolveIcon(custom, "favorite", "web")).toEqual(
      resolveIcon(context, "lucide:heart", "web"),
    );
  });
});

describe("prototype names", () => {
  const names = ["__proto__", "constructor", "toString", "hasOwnProperty"];
  const everyPlatform = ["ios", "android", "web"] as const;

  it("aren't icon names on any platform", () => {
    for (const name of names)
      for (const platform of everyPlatform) {
        expect(resolveIcon(context, name, platform)).toBeUndefined();
        expect(resolveIcon(context, `sf:${name}`, platform)).toBeUndefined();
        expect(
          resolveIcon(context, `lucide:${name}`, platform),
        ).toBeUndefined();
      }
  });

  it("fail the build as a static name on every platform", () => {
    for (const name of names)
      expect(
        iconProblems(context, [{ name, overrides: {}, where: "a" }]),
      ).toEqual([
        `Icon "${name}" doesn't resolve on ios, android, and web (a). Add an alias for it, set a per-platform override on the element, or add a set that covers ios, android, and web.`,
      ]);
  });

  it("stay out of the registry", () => {
    const uses = names.map((name) => ({ name, overrides: {}, where: "a" }));
    for (const platform of everyPlatform)
      expect(iconRegistry(context, uses, [], platform)).toEqual({});
  });
});

describe("sf: names on the web", () => {
  it("resolve through the alias that names the symbol, in the web's default set", () => {
    expect(resolveIcon(context, "sf:heart.fill", "web")).toEqual(
      resolveIcon(context, "lucide:heart", "web"),
    );
    expect(resolveIcon(context, "sf:gearshape.fill", "web")).toEqual(
      resolveIcon(context, "lucide:settings", "web"),
    );
    expect(resolveIcon(context, "sf:heart.fill", "android")).toEqual(
      resolveIcon(context, "material-symbols:favorite", "android"),
    );
  });

  it("resolve through an alias the app configures", () => {
    const custom = iconContext({
      ...options,
      aliases: { inbox: { sf: "tray", lucide: "inbox" } },
    });
    expect(resolveIcon(context, "sf:tray", "web")).toBeUndefined();
    expect(resolveIcon(custom, "sf:tray", "web")).toEqual(
      resolveIcon(context, "lucide:inbox", "web"),
    );
  });

  it("don't resolve through an alias without a name in the web's default set", () => {
    const custom = iconContext({
      ...options,
      aliases: { pin: { sf: "pin.fill", hugeicons: "pin" } },
    });
    expect(resolveIcon(custom, "sf:pin.fill", "web")).toBeUndefined();
    expect(
      resolveIcon(
        iconContext({ ...options, default: { web: "sf" } }),
        "sf:heart.fill",
        "web",
      ),
    ).toBeUndefined();
  });

  it("don't stand in for a set the app didn't configure", () => {
    const native = iconContext({
      sets: [sf(), materialSymbols()],
      default: { ios: "sf", android: "material-symbols" },
    });
    expect(resolveIcon(native, "lucide:heart", "ios")).toBeUndefined();
    expect(
      resolveIcon(native, "hugeicons:favourite", "android"),
    ).toBeUndefined();
    expect(
      iconProblems(native, [
        { name: "lucide:heart", overrides: {}, where: "src/App.svelte:1" },
      ]),
    ).toEqual([
      'Icon "lucide:heart" doesn\'t resolve on ios and android (src/App.svelte:1). Add an alias for it, set a per-platform override on the element, or add a set that covers ios and android.',
    ]);
  });

  it("fail the web build without an alias or a web override", () => {
    const uses = [
      { name: "sf:tray", overrides: {}, where: "src/Inbox.svelte:3" },
      {
        name: "sf:tray",
        overrides: { web: "lucide:inbox" },
        where: "src/Inbox.svelte:7",
      },
      { name: "sf:envelope.fill", overrides: {}, where: "src/Inbox.svelte:9" },
    ];
    const web = iconContext({ ...options, default: { web: "lucide" } });
    expect(iconProblems(web, uses)).toEqual([
      'Icon "sf:tray" doesn\'t resolve on web (src/Inbox.svelte:3). Add an alias for it, set a per-platform override on the element, or add a set that covers web.',
    ]);
  });
});

describe("app SVGs", () => {
  const directory = temporaryProject({
    "script.svg":
      '<svg viewBox="0 0 16 16"><script>alert(1)</script><path d="M0 0h1"/></svg>',
    "foreign.svg":
      '<svg viewBox="0 0 16 16"><foreignObject><div>hi</div></foreignObject></svg>',
    "link.svg":
      '<svg viewBox="0 0 16 16"><use href="javascript:alert(1)"/></svg>',
    "handlers.svg":
      '<svg viewBox="0 0 16 16" onload="alert(1)"><path d="M0 0h1" onclick="alert(1)" fill="url(javascript:alert(1))"/></svg>',
  });
  const set = folder(directory);

  it("can't hold scripts, foreign content, or links", () => {
    expect(() => set.resolve("script")).toThrow("<script>");
    expect(() => set.resolve("foreign")).toThrow("<foreignObject>");
    expect(() => set.resolve("link")).toThrow("isn't defined in the icon");
  });

  it("keep only path data and paint, not event handlers", () => {
    const resolved = set.resolve("handlers");
    if (resolved?.kind !== "vector") throw new Error("handlers isn't a vector");
    const [shape] = resolved.icon.shapes;
    expect(
      Object.keys(shape ?? {}).toSorted((a, b) => a.localeCompare(b)),
    ).toEqual([
      "d",
      "fill",
      "fillRule",
      "lineCap",
      "lineJoin",
      "opacity",
      "stroke",
      "strokeWidth",
      "transform",
    ]);
    expect(JSON.stringify(resolved.icon)).not.toContain("onclick");
    expect(JSON.stringify(resolved.icon)).not.toContain("onload");
  });
});

describe("iconProblems", () => {
  it("names the icon and every platform it can't resolve on", () => {
    const problems = iconProblems(context, [
      { name: "sf:pin.fill", overrides: {}, where: "src/Card.svelte:4" },
    ]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('"sf:pin.fill"');
    expect(problems[0]).toContain("android and web");
    expect(problems[0]).toContain("src/Card.svelte:4");
  });

  it("a per-platform override covers the platform", () => {
    expect(
      iconProblems(context, [
        {
          name: "sf:heart.fill",
          overrides: { android: "lucide:heart", web: "lucide:heart" },
          where: "src/Card.svelte:4",
        },
      ]),
    ).toEqual([]);
  });

  it("an unresolvable include name fails the build", () => {
    const problems = iconProblems(
      context,
      includedUses(["lucide:not-an-icon"]),
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("ios, android, and web");
  });
});

describe("scanIconUses", () => {
  it("collects static names, overrides, each branch of a conditional, element icons, and icon fields in a template", () => {
    const uses = scanIconUses(fixtures, root);
    expect(uses.map((use) => use.name)).toEqual([
      "favorite",
      "sf:heart.fill",
      undefined,
      "app:logo",
      "sf:star.fill",
      "material-symbols:star",
      "material-symbols:inbox",
      "sf:house",
      "material-symbols:eco",
    ]);
    expect(uses.at(-1)?.where).toMatch(/Sample\.svelte:15$/);
    const registry = iconRegistry(context, uses, [], "ios");
    expect(registry["sf:star.fill"]).toEqual({ name: "star.fill" });
    expect(registry["material-symbols:star"]).toHaveProperty("vector");
    expect(uses[1]?.overrides).toEqual({
      android: "lucide:heart",
      web: "lucide:heart",
    });
    expect(uses[3]?.overrides).toEqual({ ios: "sf:heart.fill" });
  });
});

describe("iconRegistry", () => {
  it("bundles only the names the app uses, resolved for iOS", () => {
    const uses = [
      { name: "favorite", overrides: {}, where: "a" },
      { name: "app:logo", overrides: { ios: "sf:heart.fill" }, where: "b" },
    ];
    const registry = iconRegistry(context, uses, ["lucide:star"], "ios");
    expect(
      Object.keys(registry).toSorted((a, b) => a.localeCompare(b)),
    ).toEqual(["favorite", "lucide:star", "sf:heart.fill"]);
    expect(registry.favorite).toEqual({ name: "heart.fill" });
    expect(registry["lucide:star"]).toHaveProperty("vector");
    expect(iconsModule(registry, "ios")).toMatch(
      /^globalThis\.__sveltenativeIcons = \{.*\nglobalThis\.__sveltenativeIconPlatform = "ios";\n$/s,
    );
  });

  it("resolves the overrides and the default set of the platform it builds for", () => {
    const uses = [
      { name: "favorite", overrides: {}, where: "a" },
      { name: "app:logo", overrides: { ios: "sf:heart.fill" }, where: "b" },
    ];
    const registry = iconRegistry(context, uses, [], "android");
    expect(
      Object.keys(registry).toSorted((a, b) => a.localeCompare(b)),
    ).toEqual(["app:logo", "favorite"]);
    expect(registry.favorite).toHaveProperty("vector");
  });
});

describe("iconTypes", () => {
  it("narrows names to aliases, configured prefixes, and included names", () => {
    const types = iconTypes(context, ["lucide:star"]);
    expect(types).toContain('"favorite"');
    expect(types).toContain(`\`lucide:\${string}\``);
    expect(types).toContain('"lucide:star"');
    expect(types).toContain(`\`app:\${string}\``);
    expect(types).not.toContain(`\`fontawesome:\${string}\``);
  });
});

function temporaryProject(files: Record<string, string>): string {
  const directory = mkdtempSync(path.join(tmpdir(), "sn-icons-"));
  for (const [name, source] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(directory, name)), { recursive: true });
    writeFileSync(path.join(directory, name), source);
  }
  return directory;
}

describe("conditional icon names", () => {
  const directory = temporaryProject({
    "A.svelte": `<sn-icon name={on ? "sf:heart.fill" : "sf:star.fill"} android="lucide:bell" web="lucide:bell"></sn-icon>`,
    "B.svelte": `<sn-icon name="lucide:heart" ios={on ? "sf:pin" : "sf:pin.fill"}></sn-icon>`,
  });

  it("every branch keeps the platform overrides of its element", () => {
    const uses = scanIconUses(directory, directory);
    expect(iconProblems(context, uses)).toEqual([]);
    expect(Object.keys(iconRegistry(context, uses, [], "android"))).toEqual([
      "lucide:bell",
      "lucide:heart",
    ]);
    expect(
      Object.keys(iconRegistry(context, uses, [], "ios")).toSorted((a, b) =>
        a.localeCompare(b),
      ),
    ).toEqual(["sf:heart.fill", "sf:pin", "sf:pin.fill", "sf:star.fill"]);
  });
});

describe("iconScanner", () => {
  it("a refresh rereads only the file that changed", () => {
    const directory = temporaryProject({
      "A.svelte": `<sn-icon name="lucide:heart"></sn-icon>`,
      "B.svelte": `<sn-icon name="lucide:star"></sn-icon>`,
    });
    const scanner = iconScanner(directory, directory);
    const names = (): Array<string | undefined> =>
      scanner
        .uses()
        .map((use) => use.name)
        .toSorted((a = "", b = "") => a.localeCompare(b));
    expect(names()).toEqual(["lucide:heart", "lucide:star"]);
    writeFileSync(
      path.join(directory, "A.svelte"),
      `<sn-icon name="lucide:bell"></sn-icon>`,
    );
    writeFileSync(
      path.join(directory, "B.svelte"),
      `<sn-icon name="lucide:moon"></sn-icon>`,
    );
    scanner.refresh(path.join(directory, "A.svelte"));
    expect(names()).toEqual(["lucide:bell", "lucide:star"]);
    scanner.refresh(path.join(directory, "C.svelte"));
    writeFileSync(
      path.join(directory, "C.svelte"),
      `<sn-icon name="lucide:sun"></sn-icon>`,
    );
    scanner.refresh(path.join(directory, "C.svelte"));
    expect(names()).toEqual(["lucide:bell", "lucide:star", "lucide:sun"]);
    scanner.reset();
    expect(names()).toEqual(["lucide:bell", "lucide:moon", "lucide:sun"]);
  });
});
