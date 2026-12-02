# AI coding tools

Svelte Native comes with a check that AI coding agents can run on each Svelte file they write. It's an MCP server, and the same check also runs from the command line.

## The MCP server

Apps made with `sveltenative create` have a `.mcp.json` that starts the server, so agents that read that file, such as Claude Code, find it on their own. They also have an `AGENTS.md` that tells agents to check each file they change. For other agents, add a stdio server that runs this command in the app's folder:

```sh
npx sveltenative mcp
```

The server's `sveltenative-autofixer` tool takes the same input as the Svelte MCP's `svelte-autofixer` and returns the same `issues`, `suggestions`, and `require_another_tool_call_after_fixing`, so an agent can use it the same way. Pass the file's path as `code`, so that the check finds the app's configuration. The other tools in the server drive a running app, as described in [Driving a running app](#driving-a-running-app).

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

`sveltenative mcp` also has tools that inspect and drive an app while its dev server runs, once you start the app with `sveltenative ios`. When it starts, the dev server writes its address and a session token to a file in `~/.sveltenative/devtools`, which only your user can read and the dev server never serves; the tools send that token with each call, so other web pages and programs on the machine can't drive the app. The tools reach only apps that run on the same Mac as the dev server, such as an app in the simulator, so an app on a device or anyone else on the network never sees a call, even when the server runs with `vite --host`. When several of those apps are connected, such as an iPhone and an iPad simulator, the tools drive only the one that connected last, so relaunch the app you want to drive. When no app is connected, each tool returns an error that says so.

The tools are:

- `tree` returns the text on screen and the nodes a user can act on, each with its id, test id, accessibility label, frame, and the component file and line that created it, and it returns every node with its attributes when you pass `full`. `find` locates nodes by id, test id, accessibility label, text, or element name, and when you pass `timeoutMs` it waits for a node to appear.
- `tap`, `type_text`, `press_key`, and `swipe` act the way a user would: `tap` activates the control through iOS accessibility, as VoiceOver does, and `type_text` types into the native text field. Each of them fails with `disabled`, `inert`, `covered`, or `offscreen` when a user couldn't do the same thing, for example when an alert covers the button. `tap` also reaches controls that have no node, such as a back button or an alert's buttons, by their label. The `path` in each result says what ran: `accessibility` when iOS activated a control, `keyboard` when text went through the field, and `handler` when the node's gesture handler ran because no control was there.
- `scroll` scrolls a scroll view or a list to its top or bottom.
- `prefer` sets the appearance, the text size, or the locale that the app sees, as if the user had changed them in Settings, and `system` goes back to the device's setting.
- `screenshot`, `layout`, `environment`, `logs`, and `perf` show what the app displays and why, and `layout` reports frames, but not the size proposals that SwiftUI doesn't expose.
- `clock` pauses timers, animation frames, `Date`, and `performance.now`, and `step` advances them and settles promises between timers. While the clock is paused, native animations are off, so each change lands at once, which makes screenshots repeatable. The clock takes over the timer functions the first time you pause it, so a timer the app started before then keeps real time.
- `record_start`, `record_stop`, and `replay` write every operation and its result to an NDJSON file, then run that file again and report each result that changed.
- `run_steps` runs a list of steps, each with assertions on its result or an `expectError` code, and returns pass or fail for each step, with a screenshot of every failure.

A `run_steps` call that adds a to-do and checks for it looks like this:

```json
{
  "steps": [
    {
      "op": {
        "op": "type",
        "target": { "testid": "new-todo" },
        "text": "Buy milk"
      }
    },
    { "op": { "op": "tap", "target": { "label": "Add" } } },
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

The app's own state can't be read yet, so assert on what the screen shows. Input works on iOS and iPadOS, but the macOS and Android hosts don't support it yet.
