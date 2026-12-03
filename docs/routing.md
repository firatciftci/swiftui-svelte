# Routing

Routes are files. A `+page.svelte` file in `src/routes` is a screen, and its folder sets the URL, so `src/routes/todos/[id]/+page.svelte` is the screen for `/todos/2`. Svelte Native builds the navigation stack from the current route, so back buttons, swipe to go back, and deep links work without any stack code. Everything runs on the device, because the app has no server.

Render `<Router />` from `@sveltenative/swiftui/kit` where the stack should appear. The Vite plugin reads the `routes` folder next to your entry file.

## Route files

- `+page.svelte` is a screen. Its folder sets the URL.
- `+layout.svelte` wraps the pages below it. Render `children` inside its markup.
- `+error.svelte` shows when a load function throws or no route matches. Read `page.status` and `page.error` to describe the error.
- `+page.ts` and `+layout.ts` export a `load` function. The app runs it before the screen appears, and its return value becomes `data`.

Folder names control which URLs match:

- `[id]` matches one segment and passes it as `params.id`.
- `[[id]]` matches one segment, or no segment.
- `[...path]` matches the rest of the URL.
- `[id=digits]` matches only the segments that the `digits` matcher in `src/params/digits.ts` accepts.
- `(group)` groups routes and layouts without adding a URL segment.

A matcher file exports a `match` function that takes the segment and returns whether it matches. When `match` is a type guard, the generated `$types` type the param as that type instead of `string`:

```ts
import type { ParamMatcher } from "@sveltenative/swiftui/kit";

export const match = ((param: string): param is `${number}` =>
  /^\d+$/.test(param)) satisfies ParamMatcher;
```

With this matcher, `params.id` in `src/routes/items/[id=digits]` has the type `` `${number}` ``.

When more than one route matches a URL, the app picks the most specific one. Static segments win over matchers, matchers win over `[id]`, `[id]` wins over `[[id]]`, and `[[id]]` wins over `[...path]`. Two routes that match the same URLs stop the build with an error that names both.

To present a page as a sheet, export `presentation` from its module script: `<script module lang="ts">export const presentation = "sheet";</script>`. Export `"fullScreen"` instead to cover the whole screen, tab bar included. The user can't swipe a full-screen page away, so give it a button that calls `back()`.

## Load data

A `load` function runs before its screen appears. Throw `error(status, message)` from `@sveltenative/swiftui/kit` to show the nearest `+error.svelte`, or call `redirect(status, location)` to send the user somewhere else.

```ts
import { error } from "@sveltenative/swiftui/kit";
import type { PageLoadEvent } from "./$types";

export const load = ({ params }: PageLoadEvent) => {
  const id = Number(params.id);
  if (!todos.some((todo) => todo.id === id))
    error(404, "There's no to-do with that ID.");
  return { id };
};
```

The screen reads the result from `data`, typed through `PageProps`:

```svelte
<script lang="ts">
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>
```

The `./$types` module is generated from your route files each time the app builds, and each time `sveltenative sync` runs. It holds the TypeScript types that describe each route's `data` and `params`. The template's `npm run check` runs `sveltenative sync` first, so a new route type-checks before you build it.

### Show progress

The current screen stays in place while the next screen's `load` runs. When a load takes longer than a quarter of a second, the router shows a spinner in the navigation bar of the screen the user is looking at, or at the top of the screen with `transition="fade"`. Going back while a screen loads cancels that navigation.

To show your own indicator, pass `progress={false}` to `<Router>` and read `navigating` from `$app/state`, for example in `+layout.svelte`:

```svelte
<script lang="ts">
  import { navigating } from "$app/state";
</script>

{#if navigating.to != null}
  <hstack spacing={8} padding>
    <progress></progress>
    <p color="secondary">Loading…</p>
  </hstack>
{/if}
```

## Navigate

Import navigation helpers from `$app/navigation` and read the current route from `$app/state`:

- `goto(href, { replaceState, state, invalidateAll })` pushes a route, or replaces the current one with `replaceState`. `state` becomes `page.state` on the new screen, and the app saves it with the stack, so it comes back when the stack does. `invalidateAll` runs the `load` functions of every open screen again.
- `back()` pops the current screen.
- `popToRoot()` pops every pushed screen and returns to the first one. Import it from `$app/navigation` or `@sveltenative/swiftui/kit`.
- `invalidate(resource)`, `invalidateAll()`, and `refreshAll()` run the `load` functions again. A `load` function depends on every URL it requests through the `fetch` it receives, and on every key it passes to `depends`. `invalidate` takes one of those URLs or keys, such as `"app:items"`, or a function that receives each dependency as a `URL` and returns `true` for the ones to reload. As in SvelteKit, a relative URL or key resolves against the screen's URL, so give custom keys a scheme such as `app:`. The app has no remote functions, so `refreshAll({ includeLoadFunctions: false })` does nothing.
- `preloadData(href)` runs a route's `load` functions ahead of time and returns `{ type: "loaded", status, data }`, or `{ type: "redirect", location }` when a load redirects. The next navigation to that URL uses the result instead of loading again. A navigation or an `invalidate` call discards preloaded results.
- `preloadCode(pathname)` resolves right away, because the bundle already holds the code for every route. It throws for a path that isn't a route.
- `beforeNavigate(callback)` can cancel a navigation, `onNavigate(callback)` runs just before one, and `afterNavigate(callback)` runs once a screen appears. As in SvelteKit, `navigation.to` is `null` when the navigation leaves the app. Going back runs its hooks with `type: "popstate"`, whether it comes from `back()`, `popToRoot()`, the Back button, a swipe back, or swiping a sheet away. `back()` and `popToRoot()` run all three hooks, and `beforeNavigate` can cancel them. The Back button and the swipes have already moved the screen by the time the app hears about them, so only `afterNavigate` runs for them.
- `page` holds the `url`, `params`, `route`, `status`, `error`, `data`, and `state` for the current screen.
- `history` from `@sveltenative/swiftui/kit` lists the screens that are open in the current tab, from the root to the top, with any sheet or full-screen cover last. Each entry in `history.entries` holds the screen's `url`, `params`, `route`, and `title`, the title that the screen's page set through `useScreen()`. `history.previous` is the screen that Back returns to, or `null` on the root screen. A custom back button can use it to show its title.
- `updated.current` turns `true` once `updated.check()` finds that the server the app loaded its bundle from now serves a newer bundle. The app loads the newer bundle the next time it launches. A bundle inside the app never changes, so `updated.current` stays `false` for it.

An `a` whose `href` is a route, or a web URL on one of the router's `hosts`, pushes that route when the user taps it, as in SvelteKit, and a relative `href` resolves against the current screen's URL. Any other URL, such as another website or a `mailto:` link, opens through the system, the same way `links.open` from `@sveltenative/swiftui/native` does, and `goto` throws for those URLs. Add `data-sveltekit-replacestate` when you want the link to replace the current screen instead of pushing a new one. VoiceOver reads the element as a link; its `onclick` runs before it navigates. To run a route's `load` functions before the user taps, call `preloadData` from `$app/navigation`.

```svelte
<a href="/todos/2">Next to-do</a>
<a href="https://svelte.dev/docs">Svelte docs</a>
```

## Hooks

To run code when the app starts, or when loading a screen fails unexpectedly, add `src/hooks.client.ts`. It exports the same hooks as in SvelteKit:

- `init` runs once before the first screen loads. The router waits for the promise it returns.
- `handleError` runs when a `load` function throws something other than `error()` or `redirect()`, and when no route matches the URL. It receives `{ error, event, status, message }`, where `event` holds the `url`, `params`, and `route`. The object it returns becomes `page.error`. Without `handleError`, `page.error` is `{ message: "Internal Error" }`, or `{ message: "Not Found" }` for a URL that no route matches.

```ts
import type { ClientInit, HandleClientError } from "@sveltenative/swiftui/kit";

export const init: ClientInit = async () => {
  await openDatabase();
};

export const handleError: HandleClientError = ({ error, status, message }) => {
  reportError(error);
  return { message, code: status };
};
```

## Tabs

Pass `tabs` to `<Router>` to show a tab bar, with one navigation stack for each tab, and each tab names the URL of its first screen and its `title`, plus an optional icon name in `icon`, a `badge`, and `role: "search"`:

```svelte
<Router
  tabs={[
    { href: "/", title: "To-dos", icon: "sf:checklist", badge: remaining },
    { href: "/library", title: "Library", icon: "sf:books.vertical" },
    { href: "/search", title: "Search", role: "search" },
  ]}
/>
```

The router loads the first screen of every tab when the app starts. A navigation picks its tab from the URL:

- A tab's own URL selects the tab and goes back to its first screen.
- A URL inside a tab's URL, such as `/library/42` for the `/library` tab, selects that tab and pushes the screen onto its stack.
- Any other URL pushes onto the selected tab's stack.

Switching tabs keeps each tab's stack where the user left it, and the app saves every stack and the selected tab, so they come back at the next launch. Switching tabs runs `afterNavigate` with `type: "link"`. The tabs are read once, when the router starts, but their titles, symbols, and badges can change at any time.

## Deep links

An opened URL routes to the matching screen. The path after the app's scheme maps to the route: `yourapp://todos/2` opens `/todos/2`. Apps made with `sveltenative create` register a scheme that is the Xcode target's name in lowercase, such as `myapp`. To change it, or to register one in an app you set up yourself, edit `CFBundleURLTypes` in the app's Info.plist. To open web links too, such as universal links, list your site's hosts: `<Router hosts={["example.com"]} />` routes `https://example.com/todos/2` to `/todos/2`. The router ignores web URLs from any other host. When a link opens the app, the app shows the root screen with the linked screen on top, so Back returns to the root, and it doesn't restore the screens from the last session. On the simulator in a debug build, launch the app with `-route /todos/2` to open a route at startup, or run `npm run ios -- --route /todos/2`, which passes it for you.

SwiftUI delivers universal links through `onOpenURL`, so `SvelteView` passes them to the router like any other link. To set them up, add the Associated Domains capability to the app target in Xcode, with an entry such as `applinks:example.com`, and serve an `apple-app-site-association` file from that site, as Apple's [Supporting associated domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains) describes. The capability needs a paid Apple Developer Program membership, so apps made with `sveltenative create` don't include it.

## Transitions

By default, `<Router />` pushes screens onto a native navigation stack, with its navigation bar, back button, and swipe to go back. An app that draws its own header can pass `transition="fade"` instead. The router then shows only the top screen, without a navigation bar, and crossfades to the next screen with the `animation` you pass:

```svelte
<Router
  transition="fade"
  animation={{
    type: "timingCurve",
    curve: [0.25, 0.1, 0.25, 1],
    duration: 250,
  }}
/>
```

The screens share a namespace, so elements with the same `matchedid` on two screens morph from one to the other as the screens change. There is no swipe to go back in this mode. Call `back()` from your own gesture or button.

## Differences from SvelteKit

- The app has no server. There are no `+page.server.ts` or `+server.ts` files, server hooks, form actions, or remote functions, and the build stops with an error if `src/routes` has a server file. Fetch data from the device or from your own API.
- Screens are native. Nested layouts render inside each screen, so they remount when the user pushes a page instead of staying mounted across navigations.
- `$app/paths` exports `base` and `assets`, which are both empty strings, plus `resolve` and `asset`. `resolve("/items/[id]", { id })` fills in the parameters of a route ID. As in SvelteKit, it takes route IDs, optionally followed by a query string or a hash, such as `resolve("/search?q=fig")`, and not paths like `/items/7`. The app generates types from your routes, so `svelte-check` fails on an ID that no route has, on a missing parameter, and on parameters passed to a route that has none. `goto` and `a` take any string, so build links with `resolve` to get that check. `$app/types` exports the generated types: `RouteId`, `RouteParams<"/items/[id]">`, and `Pathname`.
- Route IDs leave out `(group)` folders. The ID of `src/routes/(marketing)/about` is `/about`, where SvelteKit's is `/(marketing)/about`. That applies to `page.route.id`, `RouteId`, and `resolve`.
- `page.data` is typed as `Record<string, unknown>` because the data from every level merges into one object.
- Each tab has its own stack. Each sheet or full-screen page renders a single page inside its own navigation stack.
- `pushState` and `replaceState` are not available.

The app restores the stack when it launches, so a user who closes the app on a detail screen returns to that screen. Pass `restore={false}` to `<Router>` so that the app starts on the root screen at every launch instead. An app without a `/` route starts with no screen until it navigates to one, and that first screen becomes the root.
