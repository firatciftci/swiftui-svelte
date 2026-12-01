# @sveltenative/sv

An [sv](https://svelte.dev/docs/cli/overview) add-on that adds a [Svelte Native](https://github.com/sveltenative/sveltenative) iOS app, whose Svelte 5 components render as native SwiftUI views, to a Svelte or SvelteKit project.

```sh
npx sv add @sveltenative/sv
```

The native app goes in a `native` folder beside the web app, with its own Vite and Svelte configs and an Xcode project. Both apps share `src/lib`. The add-on adds the `native`, `native:build`, `native:check`, and `ios` scripts to `package.json`, and leaves the web app's scripts as they are.

## Options

### `name`

The app's name on the home screen. It defaults to a name made from the project folder's name.

```sh
npx sv add @sveltenative/sv="name:My App"
```

[Getting started](https://github.com/sveltenative/sveltenative/blob/main/docs/getting-started.md#add-an-app-beside-a-svelte-or-sveltekit-app) has the rest.
