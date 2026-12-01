# @sveltenative/cli

The `sveltenative` command for [Svelte Native](https://github.com/sveltenative/sveltenative) apps, whose Svelte 5 components render as native SwiftUI views. Apps made with `npx @sveltenative/cli create` already have it as a dev dependency, and their `check`, `verify`, and `ios` scripts call it.

```sh
npx @sveltenative/cli@latest create my-app
```

| Command                        | What it does                                                                                                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sveltenative create [folder]` | Creates an app from the template, asking for what no flag answers when it runs in a terminal.                                                                                |
| `sveltenative sync`            | Writes the generated route and native module types, so `svelte-check` can run before the first build.                                                                        |
| `sveltenative ios`             | Builds the app, installs it on a simulator, and launches it. Pass `--simulator` to pick one, `--route` to open a screen, and `--release` to build the Release configuration. |
| `sveltenative doctor`          | Checks Xcode, the bundle, and the Swift package, and says how to fix what it finds.                                                                                          |
| `sveltenative fix <file>...`   | Checks Svelte files the way the app compiles them.                                                                                                                           |
| `sveltenative mcp`             | Starts the MCP server that runs the same check for AI coding tools.                                                                                                          |

Run `sveltenative --help` to see every option.
