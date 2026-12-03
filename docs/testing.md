# Testing

An app created with `--tests` has Vitest and two example tests: one for a plain function, and one that renders `App.svelte` and taps its button. To add Vitest to another app, install `vitest` and keep the `svelteNative()` plugin in `vite.config.ts`. When Vitest runs, the plugin sets up the test environment, so the app needs no `vitest.config.ts`.

The tests run your components' JavaScript in Node against a copy of the native view tree. They check what the app renders and how it responds to events. Layout, gestures in SwiftUI itself, and your Swift code need a UI test in Xcode.

## Render a component

`render` from `@sveltenative/swiftui/testing` mounts a component and returns queries for what it rendered:

```ts
import { render } from "@sveltenative/swiftui/testing";
import { expect, it } from "vitest";
import App from "./App.svelte";

it("counts taps", async () => {
  const screen = await render(App);
  await screen.tap(screen.getByText("Tap me"));
  expect(screen.getByText("Tapped 1 time")).toBeDefined();
});
```

Pass props as the second argument, as in `await render(Profile, { name: "Ada" })`. Every screen unmounts when its test ends.

## Find elements

- `getByText(text)` returns the element whose text, trimmed, equals `text`, or matches it when `text` is a regular expression. It throws when no element matches, or when more than one does, and the error prints the tree.
- `queryByText(text)` returns `undefined` when nothing matches, instead of throwing.
- `getAllByText(text)` returns every match.
- `getByTestId(id)` and `queryByTestId(id)` find the element whose `testid` is `id`.
- `getAllByName(name)` returns every element with that name, such as `"button"`.

An element has a `name`, its `attributes` in a `Map`, its `children`, and its `parent`. `serialize()` prints the whole tree as text.

## Interact

- `tap(element)` taps the `button` that holds the element, or the closest element with an `onclick` handler, and waits for the screen to update.
- `dispatch(element, type, payload)` sends any other event and waits the same way, such as `await screen.dispatch(screen.getByTestId("name"), "input", "Ada")` typing into a text field, or `"selectionchange"` with a row's `tag`, which selects that row in an `sn-list`.
- `unmount()` unmounts the screen before the test ends.
