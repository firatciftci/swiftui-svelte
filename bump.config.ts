import { defineConfig } from "bumpp";

export default defineConfig({
  commit: "chore: release v{version}",
  tag: false,
  files: [
    "package.json",
    "packages/charts/package.json",
    "packages/cli/package.json",
    "packages/maps/package.json",
    "packages/notifications/package.json",
    "packages/sv/package.json",
    "src/protocol.ts",
    "Sources/SvelteNative/Version.swift",
  ],
});
