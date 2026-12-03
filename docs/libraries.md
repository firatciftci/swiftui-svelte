# Libraries

Many Svelte libraries run in a Svelte Native app without changes, and the table below lists the ones that tests cover. The setup that other libraries need is here too: TanStack Query, tRPC, oRPC, Better Auth, Superforms, the AI SDK, and wuchale. svelte-sonner and mode-watcher run through native versions, described at the end of this page. Markdown files compiled by mdsvex render too, because the host draws the HTML tags that mdsvex writes. Charts built with d3's scale and shape modules render as well, because the host draws SVG.

## Which libraries work

Svelte Native runs real npm packages. It doesn't ship its own versions of them. Whether a library runs depends on what it needs from the browser:

1. Libraries for logic, data, and networking run unchanged, because the host provides the web APIs they call: `fetch`, `EventSource`, `WebSocket`, `localStorage`, `indexedDB`, timers, and the `URL` and encoding APIs. The group includes query and RPC clients, auth clients, validation libraries such as zod, and date and number formatting.
2. Libraries that write markup run unchanged when the host draws their tags. That covers Markdown from mdsvex and SVG charts built with d3. The host adds tags like these only when the mapping is small and general.
3. Component libraries that build on the DOM, such as bits-ui and shadcn-svelte, don't run, and there's no browser emulation to make them run. A component gets a native adapter only when it maps one-to-one onto a SwiftUI control, as svelte-sonner and mode-watcher do, and each adapter lists the options it doesn't support.

A library also can't run if it uses `bind:` on HTML elements, `on:` directives, or other syntax that Svelte's custom renderer doesn't compile. LayerChart is one example. Before you depend on a library, import it in a small screen and build the app. Svelte reports these errors when it compiles the library.

[Svelte packages](ecosystem.md) lists every package on svelte.dev's packages page, with whether it runs in the app and what to use instead when it doesn't.

## Libraries that need no setup

These packages run unchanged. A test renders each one in JavaScriptCore, the engine that runs the app's JavaScript. [Svelte packages](ecosystem.md) has the full list.

| Package                                | What runs                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@lucide/svelte` and `phosphor-svelte` | Icons, which render as `svg` with `path` and `rect` elements. Lucide's round caps and joins and its `strokeWidth`, and Phosphor's six weights, draw as they do on the web. Import each icon from its own path, such as `@lucide/svelte/icons/heart` or `phosphor-svelte/lib/Heart`, so the bundle includes only the icons you use. |
| `@tanstack/svelte-form`                | `createForm`, fields, validators, and `form.Subscribe`. Connect a field to an `input` with `value` and `oninput`.                                                                                                                                                                                                                  |
| `@tanstack/svelte-table`               | With the row models, sorting, and the rest of the headless API, you render the rows yourself in an `sn-list`.                                                                                                                                                                                                                      |
| `svelte-exmarkdown`                    | Markdown strings, rendered as the HTML tags the host draws, the same tags that mdsvex writes.                                                                                                                                                                                                                                      |
| `@unpic/svelte`                        | `Image` with a CDN URL, which renders an `img` with a sized `src`.                                                                                                                                                                                                                                                                 |
| `valibot`                              | Schemas and validation.                                                                                                                                                                                                                                                                                                            |
| `@urql/svelte`                         | `queryStore` and the other stores, over `fetch`. urql sends short queries as GET requests by default, so the server needs to accept them.                                                                                                                                                                                          |

The catalog in the example app has a page for the icons and one for `svelte-exmarkdown`.

## TanStack Query

TanStack Query needs two small changes, because its default focus and online handling assume a browser. Its focus manager listens for `visibilitychange` on `window`, which a Svelte Native app never fires. Its online manager starts out online and doesn't read `navigator.onLine` when the app launches. `connectQueryManagers` from `@sveltenative/swiftui/query` connects both managers to the app: the queries refetch when the app comes to the foreground, and they pause while it's in the background. The online state follows `navigator.onLine` and the `online` and `offline` events.

```ts
// src/queries.ts
import {
  focusManager,
  onlineManager,
  QueryClient,
} from "@tanstack/svelte-query";
import { connectQueryManagers } from "@sveltenative/swiftui/query";

connectQueryManagers({ focusManager, onlineManager });

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000 } },
});
```

Call `connectQueryManagers` once, before the app mounts. Then give the client to `QueryClientProvider` in your root component, as you would on the web.

The devtools package, `@tanstack/svelte-query-devtools`, renders in the DOM, so it doesn't run in the app. Use the query client's own state in a screen when you need to inspect it.

## tRPC

`@trpc/client` works with `httpBatchLink`, `httpBatchStreamLink`, `httpLink`, and `httpSubscriptionLink`, with the `superjson` transformer on both the client and the server. Batched queries share one request, and a query that returns an async generator streams its values through `httpBatchStreamLink`.

```ts
// src/trpc.ts
import {
  createTRPCClient,
  httpBatchLink,
  httpSubscriptionLink,
  splitLink,
} from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../server/router.ts";

const url = "https://api.example.com/trpc";

export const trpc = createTRPCClient<AppRouter>({
  links: [
    splitLink({
      condition: (operation) => operation.type === "subscription",
      true: httpSubscriptionLink({ url, transformer: superjson }),
      false: httpBatchLink({ url, transformer: superjson }),
    }),
  ],
});
```

`httpSubscriptionLink` uses the host's `EventSource`, which reconnects after a dropped connection and sends `Last-Event-ID` with each reconnect, so tracked events resume where they stopped. A subscription request sends cookies only when the `EventSource` has `withCredentials: true`, which you set through the link's `eventSourceOptions`. [Web APIs](web-apis.md) explains which requests send cookies.

## oRPC

`RPCLink` from `@orpc/client/fetch` calls procedures over `fetch`. An event iterator, such as a procedure that returns an async generator, streams as server-sent events, and the client reads it with `for await`.

```ts
// src/orpc.ts
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";
import type { router } from "../server/router.ts";

export const client = createORPCClient<RouterClient<typeof router>>(
  new RPCLink({ url: "https://api.example.com/rpc" }),
);

for await (const tick of await client.ticker()) {
  console.log(tick);
}
```

## Better Auth

Use the Svelte entry, `better-auth/svelte`, which keeps the session in a store that works with `$session`. Set `baseURL` to an absolute URL. The host has no page location to resolve a relative path against.

```ts
// src/auth-client.ts
import { createAuthClient } from "better-auth/svelte";

export const authClient = createAuthClient({
  baseURL: "https://api.example.com",
});
```

Better Auth checks the `Origin` of each POST and rejects one from an origin it doesn't trust. The host sends the app's own origin, `sveltenative://` followed by its bundle identifier in lowercase, so list it under `trustedOrigins` on the server:

```ts
// server: auth.ts
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  trustedOrigins: ["sveltenative://com.example.notes"],
});
```

See [Origins and CORS](web-apis.md#origins-and-cors) for when the host sends `Origin`.

```svelte
<script lang="ts">
  import { onActive } from "@sveltenative/swiftui/app";
  import { authClient } from "./auth-client.ts";

  const session = authClient.useSession();

  let email = $state("");
  let password = $state("");
  let failure: string | null = $state(null);

  async function signIn() {
    const result = await authClient.signIn.email({ email, password });
    failure = result.error?.message ?? null;
  }

  $effect(() => onActive(() => void session.get().refetch()));
</script>

<sn-stack>
  <sn-screen title="Sign in">
    <sn-list>
      {#if $session.data}
        <p>Signed in as {$session.data.user.email}</p>
      {:else}
        <input
          placeholder="Email"
          value={email}
          oninput={(event) => (email = event.currentTarget.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          oninput={(event) => (password = event.currentTarget.value)}
        />
        <button variant="prominent" onclick={signIn}>Sign in</button>
        {#if failure != null}
          <p>{failure}</p>
        {/if}
      {/if}
    </sn-list>
  </sn-screen>
</sn-stack>
```

The focus refetch in Better Auth's client never runs here, because it listens for `visibilitychange` on `document`. The `onActive` line above refetches the session when the app comes to the foreground.

Social sign-in doesn't work yet. Better Auth's client sends the browser to the provider by assigning `window.location`, and the host has no way to open a sign-in page in a web authentication session. `signIn.social` still returns the provider URL, so you can open it yourself, but the callback needs a native module for web authentication sessions, which the host doesn't include yet.

## mdsvex

[mdsvex](https://mdsvex.pngwn.io) compiles Markdown files to Svelte components, and those components run unchanged in the app. The host draws the HTML tags that mdsvex writes with SwiftUI views: headings, paragraphs, lists, block quotes, code blocks, horizontal rules, images, and tables. Add the mdsvex plugin before the Svelte plugin, and give the Svelte plugin the `.md` extension:

```ts
// vite.config.ts
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { mdsvex } from "mdsvex";
import { svelteNative } from "@sveltenative/swiftui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    mdsvex({ extensions: [".md"] }),
    svelte({ extensions: [".svelte", ".md"] }),
    svelteNative({
      entry: "src/main.ts",
      outFile: "ios/MyApp/JavaScript/app.js",
    }),
  ],
});
```

TypeScript needs a declaration for `.md` imports. Put it in a `.d.ts` file of its own, such as `src/markdown.d.ts`:

```ts
declare module "*.md" {
  import type { Component } from "svelte";

  const component: Component;
  export default component;
}
```

Then import a Markdown file like any other component and put it in a scrolling `div` so that a long document scrolls:

```svelte
<script lang="ts">
  import Guide from "./guide.md";
</script>

<div class="overflow-y-auto">
  <vstack spacing={12} padding>
    <Guide />
  </vstack>
</div>
```

Each block fills the width and starts at the leading edge, as it does on the web, and the `vstack` around the document sets the space between blocks. Headings use the title text styles, and VoiceOver reads them as headings. VoiceOver reads an image's `alt` text as its label, and links open in the browser. Code blocks scroll sideways instead of wrapping. mdsvex's syntax highlighting adds `class` names to the code, but those classes have no styles in the app, so code shows in one color.

## d3 and SVG

d3's scale, shape, and array modules compute numbers and path strings without touching the DOM, so they run unchanged. Use them the way Svelte's own d3 examples do: compute the values in the script and write the SVG in the markup. The host draws an `svg` element and everything inside it with one SwiftUI `Canvas`.

```svelte
<script lang="ts">
  import { scaleLinear } from "d3-scale";
  import { line } from "d3-shape";

  const values = [3, 7, 4, 9];
  const x = scaleLinear().domain([0, 3]).range([0, 300]);
  const y = scaleLinear().domain([0, 10]).range([150, 0]);
  const path = line<number>()
    .x((_, index) => x(index))
    .y((value) => y(value))(values);
</script>

<svg width="300" height="150" viewBox="0 0 300 150" aria-label="Weekly visits">
  <path d={path ?? ""} fill="none" stroke="steelblue" stroke-width="2" />
</svg>
```

The host draws `path`, `rect` (with `rx` and `ry`), `circle`, `ellipse`, `line`, `polyline`, `polygon`, and `text`, and `g` groups them. `transform` takes `translate`, `scale`, `rotate`, `skewX`, `skewY`, and `matrix`, on groups and on single elements. These presentation attributes work and are inherited by children, as attributes or in `style`: `fill`, `stroke`, `stroke-width`, `fill-opacity`, `stroke-opacity`, `stroke-linecap`, `stroke-linejoin`, `stroke-dasharray`, `stroke-dashoffset`, `fill-rule`, `font-size`, `font-weight`, `font-family`, `text-anchor`, and `dominant-baseline`. `opacity`, `display="none"`, and `visibility="hidden"` work too. Colors can take any form from [Colors and shapes](elements.md#colors-and-shapes), or `currentColor`, which follows the foreground color around the `svg`. `text` takes `x`, `y`, `dx`, and `dy`, including `em` offsets such as `dy="0.32em"`.

The `svg` sizes itself the way a browser sizes it. With `width` and `height`, it has that size. With only a `viewBox`, it fills the width and takes its height from the `viewBox` proportions. The drawing scales into the `viewBox` and is centered, unless `preserveAspectRatio` is `none`. VoiceOver reads the drawing as an image labeled by the text of the elements that `aria-labelledby` names, by `aria-label`, or by a `title` child, in that order; a drawing without any of them is decorative and VoiceOver skips it, even when it has `role="img"`, which icon libraries such as Phosphor set on every icon. VoiceOver also skips the drawing when `aria-hidden` is `"true"`.

Some SVG features don't draw: gradients, patterns, clip paths, masks, filters, markers, `use`, `image`, `foreignObject`, and `tspan` positions. Events work on the `svg` element but not on the shapes inside it. The d3 modules that change the DOM, such as d3-selection, d3-axis, d3-zoom, and d3-brush, don't run, so draw axes with `scale.ticks()` in the markup instead. LayerChart doesn't run either. Its components measure `div` elements and bind to DOM elements, which Svelte's custom renderer doesn't support.

## Superforms and zod

zod runs unchanged, and the client side of [Superforms](https://superforms.rocks) runs too: `superForm`, its stores, and client validation with a schema adapter such as zod's. Use Superforms in SPA mode and bind the fields with `bind:value`:

```svelte
<script lang="ts">
  import { defaults, superForm } from "sveltekit-superforms";
  import { zod } from "sveltekit-superforms/adapters/zod4";
  import { z } from "zod";

  const schema = z.object({ name: z.string().min(2), email: z.email() });

  const { form, errors, validateForm } = superForm(defaults(zod(schema)), {
    SPA: true,
    validators: zod(schema),
  });

  async function save() {
    const result = await validateForm({ update: true });
    if (result.valid) await api.signUp(result.data);
  }
</script>

<form>
  <input placeholder="Name" bind:value={$form.name} />
  {#if $errors.name}<p color="red">{$errors.name[0]}</p>{/if}
  <input placeholder="Email" bind:value={$form.email} />
  {#if $errors.email}<p color="red">{$errors.email[0]}</p>{/if}
  <button onclick={save}>Sign up</button>
</form>
```

Errors update as the fields change, the way they do on the web. Since the app has no native form submission, `use:enhance`, `submit()`, and `onUpdate` don't run. Call `validateForm()` and send the valid data yourself, for example with a tRPC or oRPC client. Import the adapter from its own path, such as `sveltekit-superforms/adapters/zod4`. Importing from `sveltekit-superforms/adapters` bundles the other adapters too. That adds about 15 KB.

The Vite plugin swaps Superforms' `SuperDebug` for a native view that shows the data as JSON. `$app/forms` is available too: `deserialize` reads a form action's response, and `applyAction` sets `page.form`, follows a redirect, or shows the error page. Since the app has no native form submission, there is no `enhance`, and calling it is a type error that points you to `superForm`.

## AI SDK

`Chat` from `@ai-sdk/svelte` streams replies over `fetch`. The app has no page origin, so a relative path such as the default `/api/chat` doesn't resolve. Give the transport the full URL of your server's chat route:

```svelte
<script lang="ts">
  import { Chat } from "@ai-sdk/svelte";
  import { DefaultChatTransport } from "ai";

  const chat = new Chat({
    transport: new DefaultChatTransport({
      api: "https://example.com/api/chat",
    }),
  });
  let text = $state("");
</script>

{#each chat.messages as message (message.id)}
  <p>
    {#each message.parts as part, index (index)}
      {#if part.type === "text"}{part.text}{/if}
    {/each}
  </p>
{/each}
<input bind:value={text} />
<button
  onclick={() => {
    chat.sendMessage({ text });
    text = "";
  }}>Send</button
>
```

The server is an ordinary AI SDK route that returns `toUIMessageStreamResponse()`. `chat.status` changes from `"submitted"` to `"streaming"` to `"ready"`, and the reply's text grows as each chunk arrives.

## wuchale

[wuchale](https://wuchale.dev) finds the text in your components when the app builds and replaces it with lookups in a catalog for each locale. It finds the text inside native elements such as `p` and `button`. Install `wuchale` and `@wuchale/svelte`, and add its Vite plugin before `svelte()`:

```ts
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteNative } from "@sveltenative/swiftui/vite";
import { defineConfig } from "vite";
import { wuchale } from "wuchale/vite";

export default defineConfig({
  plugins: [
    wuchale(),
    svelte(),
    svelteNative({
      entry: "src/main.ts",
      outFile: "ios/App/JavaScript/app.js",
    }),
  ],
});
```

Then add `wuchale.config.js` next to it:

```js
import { adapter as svelte } from "@wuchale/svelte";
import { defineConfig } from "wuchale";

export default defineConfig({
  locales: ["en", "es"],
  adapters: { main: svelte() },
});
```

The dev server writes a `.po` file for each locale to `src/locales`, along with a loader. Load a locale before you render the text:

```svelte
<script lang="ts">
  import { loadLocale } from "wuchale/load-utils";
  import "./locales/main.loader.svelte.js";

  let locale = $state("es");
</script>

{#await loadLocale(locale) then}
  <p>Hello!</p>
{/await}
```

The build puts every locale's catalog in `app.js`, so switching locales doesn't need the network.

## svelte-sonner and mode-watcher

Svelte Native has native versions of [svelte-sonner](https://github.com/wobsoriano/svelte-sonner) and [mode-watcher](https://mode-watcher.sveco.dev). The Vite plugin redirects imports of `svelte-sonner` to `@sveltenative/swiftui/sonner` and imports of `mode-watcher` to `@sveltenative/swiftui/mode-watcher`, so web code that uses them runs unchanged. The real packages render DOM elements and read `document`, so they can't run in the app.

The redirect means the real packages are never bundled. TypeScript still reads their types from the installed packages, so install them, or import from `@sveltenative/swiftui/sonner` and `@sveltenative/swiftui/mode-watcher` directly, which skips the redirect. Use only the options listed below. The types of the real packages include options this version doesn't support, and those compile but do nothing at runtime.

### Toasts

Place `<Toaster />` in a `zstack` above the content it should cover, usually at the root of the app. A sheet covers the root toaster, so give a sheet its own `Toaster` with an `id`, and send its toasts there with `toasterId`.

```svelte
<script lang="ts">
  import { toast, Toaster } from "svelte-sonner";
</script>

<zstack>
  <button onclick={() => toast.success("Saved")}>Save</button>
  <Toaster richColors />
</zstack>
```

`toast` supports `toast(message, options)`, `toast.success`, `toast.error`, `toast.info`, `toast.warning`, `toast.loading`, `toast.message`, `toast.promise`, `toast.custom`, `toast.dismiss`, and `toast.getActiveToasts`. `useSonner()` returns the active toasts. The options are `id`, `description`, `duration`, `action`, `cancel`, `closeButton`, `dismissible`, `richColors`, `toasterId`, `onDismiss`, and `onAutoClose`. Giving a toast an `id` that's already showing updates it, as `toast.promise` does when it moves from loading to success.

`Toaster` takes `id`, `theme`, `position`, `expand`, `duration`, `gap`, `visibleToasts`, `closeButton`, and `richColors`. The default look uses Liquid Glass on iOS 26 and later, and a material before that. Swipe a toast to dismiss it.

For your own look, pass a component to `toast.custom`. The component receives the `componentProps` you pass, and a `closeToast` function that dismisses the toast:

```ts
toast.custom(RatingToast, { componentProps: { stars: 4 } });
```

These options aren't supported: `title` and `description` as components, `icon`, `class`, `style`, `classes`, `unstyled`, `toastOptions`, `hotkey`, `offset`, `swipeDirections`, `pauseWhenPageIsHidden`, `invert`, and `dir`.

### Color scheme with mode-watcher

Mount `<ModeWatcher />` once, at the root. It sends the saved preference to the host, which applies it to the `SvelteView` and everything inside it, so a `SvelteView` embedded in a SwiftUI screen doesn't change the views around it. `dark:` classes and the SwiftUI environment follow the app's color scheme, so they match the choice. Presentations that UIKit draws over the window, such as alerts and the share sheet, follow the window's color scheme instead. When the `SvelteView` is the whole app, mark it `.colorSchemeScope(.window)`, and the host applies the choice to its window, including those presentations.

- `userPrefersMode.current` is `"light"`, `"dark"`, or `"system"`, and assigning it saves the choice in `localStorage` under `mode-watcher-mode`.
- `setMode`, `toggleMode`, and `resetMode` change the preference. `toggleMode` switches between light and dark from the mode the app shows.
- `mode.current` is the mode the app shows, `"light"` or `"dark"`.
- `systemPrefersMode.current` is the device setting.

`<ModeWatcher>` accepts two of mode-watcher's props: `modeStorageKey`, the `localStorage` key the preference is saved under (`mode-watcher-mode` by default), and `defaultMode`, the preference to use when nothing is saved (`"system"` by default). The other props, such as `track`, `themeStorageKey`, and `darkClassNames`, compile but do nothing.

The `prefers-color-scheme` media query follows the device setting, not the app's choice, as it does in a browser that overrides the color scheme.
