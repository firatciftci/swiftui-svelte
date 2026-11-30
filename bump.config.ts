import { defineConfig } from "bumpp";

export default defineConfig({
  commit: "chore: release v{version}",
  files: [
    "package.json",
    "packages/cli/package.json",
    "packages/create/package.json",
    "packages/charts/package.json",
    "src/protocol.ts",
    "Sources/SvelteNative/Version.swift",
  ],
});
