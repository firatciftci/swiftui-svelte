import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";
import { describe, expect, it } from "vitest";
import { sync } from "@sveltenative/swiftui/sync";
import { tailwind } from "../src/tailwind/vite.ts";

const css = `@import "tailwindcss";
@custom-variant dark (&:is(.dark *));

@theme {
  --color-brand: oklch(0.6285 0.1344 146.92);
  --color-ink: light-dark(#111111, #f5f5f5);
  --color-overlay: rgb(0 0 0 / 50%);
  --spacing: 0.25rem;
  --radius-card: 12px;
  --text-title: 1.5rem;
  --text-title--line-height: 2rem;
  --font-display: "Source Serif 4", serif;
  --font-weight-heavy: 800;
  --tracking-snug: 0.05em;
  --ease-snap: cubic-bezier(0.2, 0, 0, 1);
}

@theme inline {
  --color-primary: var(--primary);
}

:root {
  --primary: #2563eb;
}

.dark {
  --primary: #60a5fa;
}
`;

const typescript = `export const theme = {
  colorBrand: "#499e56",
  colorInk: "light-dark(#111111, #f5f5f5)",
  colorOverlay: "#00000080",
  colorPrimary: "light-dark(#2563eb, #60a5fa)",
  fontDisplay: "SourceSerif4-Regular",
  fontWeightHeavy: 800,
  radiusCard: 12,
  spacing: 4,
  textTitle: 24,
  textTitleLineHeight: 32,
} as const;
`;

const swift = `import SwiftUI

nonisolated enum Theme {
    static let colorBrand = color(0x499E_56FF)
    static let colorInk = color(0x1111_11FF, dark: 0xF5F5_F5FF)
    static let colorOverlay = color(0x0000_0080)
    static let colorPrimary = color(0x2563_EBFF, dark: 0x60A5_FAFF)
    static let fontDisplay = "SourceSerif4-Regular"
    static let fontWeightHeavy = Font.Weight.heavy
    static let radiusCard: CGFloat = 12
    static let spacing: CGFloat = 4
    static let textTitle: CGFloat = 24
    static let textTitleLineHeight: CGFloat = 32

    private static func color(_ light: UInt32, dark: UInt32? = nil) -> Color {
        guard let dark else { return rgba(light) }
        #if canImport(UIKit)
            return Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(rgba(dark)) : UIColor(rgba(light)) })
        #else
            return Color(
                NSColor(name: nil) { $0.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua ? NSColor(rgba(dark)) : NSColor(rgba(light)) })
        #endif
    }

    private static func rgba(_ value: UInt32) -> Color {
        Color(
            .sRGB, red: Double(value >> 24 & 0xFF) / 255, green: Double(value >> 16 & 0xFF) / 255,
            blue: Double(value >> 8 & 0xFF) / 255, opacity: Double(value & 0xFF) / 255)
    }
}
`;

const options = {
  css: "src/app.css",
  fonts: { "Source Serif 4": "SourceSerif4-Regular" },
  tokens: { ts: "src/theme.ts", swift: "ios/App/Theme.swift" },
};

function project(config = ""): string {
  const cache = path.resolve(import.meta.dirname, "../node_modules/.cache");
  mkdirSync(cache, { recursive: true });
  const root = mkdtempSync(path.join(cache, "tokens-"));
  mkdirSync(path.join(root, "src"));
  writeFileSync(path.join(root, "src/app.css"), css);
  writeFileSync(
    path.join(root, "src/App.svelte"),
    '<txt class="text-brand">Hi</txt>\n',
  );
  if (config !== "") writeFileSync(path.join(root, "vite.config.ts"), config);
  return root;
}

function generated(root: string): { ts: string; swift: string } {
  return {
    ts: readFileSync(path.join(root, "src/theme.ts"), "utf8"),
    swift: readFileSync(path.join(root, "ios/App/Theme.swift"), "utf8"),
  };
}

describe("design tokens", () => {
  it("writes the @theme as a TS module and as Swift constants when the class table loads", async () => {
    const root = project();
    const server = await createServer({
      root,
      configFile: false,
      logLevel: "silent",
      plugins: [tailwind(options)],
      server: { port: 0, hmr: false, ws: false },
    });
    try {
      await server.environments.client.pluginContainer.load(
        "\0virtual:sveltenative/tailwind",
      );
    } finally {
      await server.close();
    }
    expect(generated(root)).toEqual({ ts: typescript, swift });
  }, 60_000);

  it("writes them on sveltenative sync, without a build", async () => {
    const native = JSON.stringify(
      path.resolve(import.meta.dirname, "../src/vite.ts"),
    );
    const classes = JSON.stringify(
      path.resolve(import.meta.dirname, "../src/tailwind/vite.ts"),
    );
    const root = project(
      `import { svelteNative } from ${native};\nimport { tailwind } from ${classes};\nexport default { plugins: [tailwind(${JSON.stringify(options)}), svelteNative({ outFile: "app.js" })] };\n`,
    );
    await sync(root);
    expect(generated(root)).toEqual({ ts: typescript, swift });
  }, 60_000);
});
