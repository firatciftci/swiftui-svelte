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

## Driving a running app

`sveltenative devtools` is an MCP server that inspects and drives a Svelte Native app while its dev server runs. Run it in the app's folder, and add it to your agent the same way you add `sveltenative mcp`:

```sh
npx sveltenative devtools
```

Start the app first with `sveltenative ios`, after which the server finds the running dev server through `node_modules/.sveltenative/devtools.json`, which the dev server writes when it starts. When no app is connected, each tool returns an error that says so.

The tools are:

- `tree` and `find` locate nodes by id, test id, accessibility label, text, or element name, and each node reports the component file and line that created it, and you can pass `timeoutMs` to `find` to wait for a node to appear.
- Each of `tap`, `type_text`, `press_key`, `scroll`, and `swipe` acts on a node, and its result says which path ran: `handler` means the node's gesture handler ran with the payload a touch sends, and `binding` means the field's own change path ran. Because SwiftUI doesn't accept injected touches, no operation is a real touch.
- `screenshot`, `layout`, `environment`, `logs`, and `perf` show what the app displays and why. `layout` reports frames, but not the size proposals that SwiftUI doesn't expose.
- `clock` pauses timers, animation frames, `Date`, and `performance.now`, and `step` advances them. SwiftUI's own animations keep running, so pause the clock and wait for a screen to settle before you take a screenshot.
- `record_start`, `record_stop`, and `replay` write every operation and its result to an NDJSON file, and then run the file again and report each result that changed.
- `verify` runs a list of steps, each with assertions on its result, and returns pass or fail for each step, with a screenshot of every failure.

A `verify` call that checks for a to-do looks like this:

```json
{
  "steps": [
    {
      "name": "the new to-do is listed",
      "op": {
        "op": "find",
        "selector": { "text": "Buy milk" },
        "timeoutMs": 5000
      },
      "expect": [{ "path": "matches.0.text", "equals": "Buy milk" }]
    }
  ]
}
```

The app's own state can't be read yet, so assert on what the screen shows; the Android host doesn't support these tools yet.
