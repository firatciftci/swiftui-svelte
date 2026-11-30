# AGENTS.md

This app's Svelte components render as native SwiftUI views on iOS through swiftui-svelte. Its elements are SwiftUI views such as `vstack`, `txt`, and `btn`, and `swiftui-svelte/elements` types every element and attribute.

Check each Svelte component or module you write or change with the `swiftui-svelte-autofixer` MCP tool, which `.mcp.json` serves, or with `npx swiftui-svelte fix <file>...`, and fix what it reports until it reports nothing. Use it in place of the Svelte MCP's `svelte-autofixer`: that tool compiles without this app's `svelte.config.js`, so it rejects every `bind:` on an element and its other checks never run.
