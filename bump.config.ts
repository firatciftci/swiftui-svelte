import { defineConfig } from "bumpp";

export default defineConfig({
  commit: "chore: release v{version}",
  files: [
    "package.json",
    "packages/create-swiftui-svelte/package.json",
    "packages/charts/package.json",
    "src/protocol.ts",
    "Sources/SvelteSwiftUI/Version.swift",
  ],
});
