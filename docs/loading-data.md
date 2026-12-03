# Loading data

Data for a screen comes from the `load` function in its route's `+page.ts`, the same way it does in SvelteKit. When data changes while the screen is open, such as the next page of a list, results as the user types, or a refresh, use an attachment that aborts its request in its cleanup; `onrefresh` is for pull to refresh, and an `IntersectionObserver` on the last row loads the next page. `fetch` works the way it does in a browser, backed by `URLSession`, so most of what you know about loading data on the web carries over.

## Data for a screen

A `load` function runs before its screen appears, and its return value becomes the screen's `data`. Use the `fetch` it receives, so the app knows which URLs the screen depends on:

```ts
import { error } from "@sveltenative/swiftui/kit";
import type { PageLoadEvent } from "./$types";

export const load = async ({ params, fetch, depends }: PageLoadEvent) => {
  depends("app:repo");
  const response = await fetch(
    `https://api.github.com/repos/sveltejs/${params.name}`,
  );
  if (!response.ok) error(response.status, "Couldn't load the repository.");
  return {
    repo: (await response.json()) as { full_name: string; description: string },
  };
};
```

```svelte
<script lang="ts">
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<sn-screen title={data.repo.full_name}>
  <p>{data.repo.description}</p>
</sn-screen>
```

To load it again after the data changes, call `invalidate` from `@sveltenative/swiftui/kit` with a URL the `load` function fetched or a key it passed to `depends`, such as `invalidate("app:repo")`. `invalidateAll()` runs every open screen's `load` again. Give custom keys a scheme such as `app:`. [Routing](routing.md#load-data) covers `load` in full, with `parent`, errors, redirects, and preloading.

## Paging, search, and refresh

This screen loads Svelte's repositories from GitHub 20 at a time. It shows a spinner while a page loads, an error with a button to try again, the next page when the user scrolls to the end, and fresh data when the user pulls down:

```svelte
<script lang="ts">
  import { untrack } from "svelte";
  type Repo = { id: number; full_name: string; stargazers_count: number };

  let repos: Array<Repo> = $state([]);
  let failure: string | null = $state(null);
  let loading = $state(false);
  let page = 1;
  let finished = false;

  async function load(signal?: AbortSignal) {
    if (loading || finished) return;
    loading = true;
    failure = null;
    try {
      const response = await fetch(
        `https://api.github.com/orgs/sveltejs/repos?per_page=20&page=${page}`,
        { signal },
      );
      if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
      const next = (await response.json()) as Array<Repo>;
      repos.push(...next);
      page += 1;
      finished = next.length < 20;
    } catch (error) {
      if (!signal?.aborted)
        failure = error instanceof Error ? error.message : String(error);
    } finally {
      loading = false;
    }
  }

  async function refresh(signal: AbortSignal) {
    repos = [];
    page = 1;
    finished = false;
    await load(signal);
  }
</script>

<sn-stack>
  <sn-screen title="Repositories">
    <sn-list
      {@attach () => {
        const controller = new AbortController();
        untrack(() => load(controller.signal));
        return () => controller.abort();
      }}
      onrefresh={({ detail: signal }) => refresh(signal)}
    >
      {#each repos as repo, index (repo.id)}
        <hstack
          {@attach (row) => {
            if (index !== repos.length - 1) return;
            const observer = new IntersectionObserver(
              ([entry]) => {
                if (entry?.isIntersecting === true) void load();
              },
              { rootMargin: "0px 0px 400px 0px" },
            );
            observer.observe(row);
            return () => observer.disconnect();
          }}
        >
          <label
            >{repo.full_name} <output>{repo.stargazers_count}</output></label
          >
        </hstack>
      {/each}
      {#if loading}
        <progress />
      {:else if failure != null}
        <sn-empty
          title="Couldn't load the repositories"
          icon="sf:wifi.exclamationmark"
          description={failure}
        >
          <button variant="bordered" onclick={() => load()}>Try again</button>
        </sn-empty>
      {/if}
    </sn-list>
  </sn-screen>
</sn-stack>
```

## Starting a request

- **An attachment** starts a request for as long as an element exists: create an `AbortController`, pass its signal to `fetch`, and abort it in the cleanup, as the list above does. Svelte runs the attachment again when a value it reads changes, after aborting the previous run, so reading a search query or a selected item's ID inside it loads the new data and cancels the old request. Call the loading function inside `untrack` when it reads and writes state of its own, so that the state doesn't rerun the attachment. When the user pops a screen off the stack or leaves a tab, Svelte removes its elements and cancels their requests.
- **An `IntersectionObserver`** on the last row loads the next page as the user scrolls toward the end, as in the list above, and its `rootMargin` of 400 points below the list starts the load before the row reaches the screen, so the next page is usually ready by the time the user gets there.
- **`onrefresh`** on an `sn-list` or a scrolling `div` lets the user pull down to refresh, and when the handler returns a promise, the spinner stays until that promise settles.
- **Event handlers** start any other request: a button's `onclick` or a field's `onsubmit` can be an `async` function.

Keep the state that a request fills in `$state`, as `repos`, `loading`, and `failure` are above, and Svelte updates the screen as each one changes. Values that only the loading code reads, like `page` above, can be plain variables.

## Errors and timeouts

`fetch` rejects when the network fails and resolves when the server answers, even with an error status, so check `response.ok`. When a request is aborted, it rejects with an `AbortError`, which usually isn't worth showing, so the list above checks `signal.aborted` before it shows the error. To give up on a slow server, pass `AbortSignal.timeout(10_000)` as the signal.

`navigator.onLine` says whether the device has a network connection, and the global object fires `online` and `offline` events when that changes, so you can try again when the connection comes back.

An error thrown while rendering, such as reading a property of data that hasn't arrived, is different from a failed request. Wrap the part of the screen that renders the data in `<svelte:boundary>` to show a fallback in its place. [Debugging](debugging.md) has more.

## Showing the last data right away

Saving the last response lets the screen show it at once on the next launch, while a new request runs. `localStorage` is saved in `UserDefaults`, so it survives relaunches. It suits small values such as settings, a user profile, or the first page of a list:

```ts
let repos: Array<Repo> = $state(
  JSON.parse(localStorage.getItem("repos") ?? "[]") as Array<Repo>,
);

$effect(() => {
  localStorage.setItem("repos", JSON.stringify(repos));
});
```

For larger data, write a file with the `files` module from `@sveltenative/swiftui/native`, which keeps files in the app's Application Support folder. [Native modules](native-modules.md) lists its functions.

## Live data

`WebSocket` runs on `URLSessionWebSocketTask`, with text and binary messages. Open it in an `$effect` and close it in the function the effect returns, so it closes when the component goes away:

```ts
let price = $state<number | null>(null);

$effect(() => {
  const socket = new WebSocket("wss://example.com/prices");
  socket.addEventListener("message", (event) => {
    price = Number(event.data);
  });
  return () => socket.close();
});
```

`fetch` also streams the response body as data arrives, so `response.body` works for server-sent events. [Web APIs](web-apis.md) lists the APIs and the few ways they differ from a browser.
