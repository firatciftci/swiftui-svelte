# AI coding tools

Svelte Native comes with a check that AI coding agents can run on each Svelte file they write. It's an MCP server, and the same check also runs from the command line.

## The MCP server

Apps made with `sveltenative create` have a `.mcp.json` that starts the server, so agents that read that file, such as Claude Code, find it on their own. They also have an `AGENTS.md` that tells agents to check each file they change. For other agents, add a stdio server that runs this command in the app's folder:

```sh
npx sveltenative mcp
```

The server has one tool, `sveltenative-autofixer`. It takes the same input as the Svelte MCP's `svelte-autofixer` and returns the same `issues`, `suggestions`, and `require_another_tool_call_after_fixing`, so an agent can use it the same way. Pass the file's path as `code`, so that the check finds the app's configuration.

Use it instead of `svelte-autofixer` in a Svelte Native app. `svelte-autofixer` compiles each file on its own, without the app's `svelte.config.js`, so it reports every `bind:` on an element as an error. That error also stops its other checks, so it says nothing else about those files.

The [Svelte DevTools](debugging.md#svelte-devtools) have their own MCP endpoint. It answers with data from the running app, such as the component tree, render times, and state changes.

## What it checks

For a component, the check:

- runs the preprocessors in `svelte.config.js`, including `svelteNativePreprocess()`, and compiles the result with the app's `compilerOptions`
- runs Svelte's own autofixer checks, such as passing a function to `$derived`, when `@sveltejs/mcp` is installed, as it is in new apps
- runs the app's ESLint config
- checks element names, attributes, and attribute values against the elements of Svelte Native, the same checks that print warnings while the app runs
- checks the app's native components: it has their names, and it reports a `bind:` on a native component that doesn't send the matching change event, such as `bind:zoom` without a `zoomchange` event

The native component checks use the types that the Vite plugin writes to `.sveltenative/types` each time the app builds, while the dev server runs, and when `sveltenative sync` runs. Before the first of those, the check skips them.

Every line and column points into the original file, and columns count from 1. A module, such as `counter.svelte.ts`, gets the compiler, Svelte's checks, and ESLint.

## From the command line

`sveltenative fix` runs the same check on the files you pass and prints what it finds. It exits with an error when there's an issue, so it can run in CI or a pre-commit hook:

```sh
npx sveltenative fix src/App.svelte src/lib/counter.svelte.ts
```
