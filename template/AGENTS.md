# AGENTS.md

This app's Svelte components render as native SwiftUI views on iOS through Svelte Native. Its elements are SwiftUI views such as `vstack`, `p`, and `button`, with HTML-named form controls such as `input`, `select`, and `label`, and `@sveltenative/swiftui/elements` types every element and attribute.

Check each Svelte component or module you write or change with the `sveltenative-autofixer` MCP tool, which `.mcp.json` serves, or with `npx sveltenative fix <file>...`, and fix what it reports until it reports nothing. Use it in place of the Svelte MCP's `svelte-autofixer`: that tool compiles without this app's `svelte.config.js`, so it rejects every `bind:` on an element and its other checks never run.
