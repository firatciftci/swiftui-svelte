# Navigation

Routes that are files, described in [Routing](routing.md), build the navigation stack for you. When you need to control the stack yourself, render an `sn-stack` directly. The first `sn-screen` in an `sn-stack` is the root, and every `sn-screen` after it is pushed on top; you push a screen by rendering another one, usually from an `{#each}` over a state array. When the user taps the back button or swipes back, `onpop` receives the number of pushed screens that are left, and your app trims its array to match:

```svelte
<script lang="ts">
  let stack: Array<number> = $state([]);
</script>

<sn-stack onpop={({ detail: depth }) => (stack.length = depth)}>
  <sn-screen title="To-dos">
    <!-- a button that calls stack.push(todo.id) -->
  </sn-screen>

  {#each stack as id, depth (depth)}
    <sn-screen title={`To-do ${id}`}>
      <!-- the detail for todo id -->
    </sn-screen>
  {/each}
</sn-stack>
```

Each pushed screen is a regular component, so it's mounted when it's pushed and destroyed when it's popped. Removing a screen from the array pops it with the usual animation.

## Links

An `sn-link` is a row that pushes a screen, and it has the chevron and the accessibility traits of a SwiftUI `NavigationLink`, which a `button` doesn't have. Give each link a `value`, and bind the stack's `path` to an array in your state. Tapping a link adds its value to the end of the path, and going back with the back button or a swipe removes values from the end; to show the path, render an `sn-screen` for each value in it:

```svelte
<script lang="ts">
  const fruits = ["Apples", "Pears", "Plums"];
  let path: Array<string | number> = $state([]);
</script>

<sn-stack bind:path>
  <sn-screen title="Fruits">
    <sn-list>
      {#each fruits as fruit (fruit)}
        <sn-link value={fruit}>{fruit}</sn-link>
      {/each}
    </sn-list>
  </sn-screen>

  {#each path as fruit, depth (depth)}
    <sn-screen title={String(fruit)}>
      <p>{fruit} are in season.</p>
    </sn-screen>
  {/each}
</sn-stack>
```

The values in the path are strings or numbers, the same as a row's `tag`, and an `sn-link` without a `value` only runs its `onclick`, which is enough to push a screen the way a `button` does. Outside an `sn-stack`, such as in an `sn-split` sidebar, an `sn-link` is a plain button. To push a route from markup, use an `a` with an `href` such as `/items/1`, which pushes its screen inside an `sn-stack`.

## Search

An `sn-search` inside an `sn-screen` adds a search field to the navigation bar, where `value` is the text in the field, `oninput` receives each change, and `onsubmit` fires when the user presses Search or picks a suggestion, with `prompt` as the placeholder. Set `debounce` on the `sn-search` to wait until the user stops typing before `oninput` runs, such as `debounce={300}` for a search that calls a server, though pressing Search or picking a suggestion sends the text right away. The `placement` is `automatic`, `toolbar`, `sidebar`, or `navigationBarDrawer`, and on iOS 26 the drawer stays hidden until the user scrolls down, so set `placement="navigationBarDrawer"` and `drawer="always"` to keep the field showing. `presented` is true while the user is searching; `onpresentedchange` fires when they start or cancel a search. `bind:value`, `bind:presented`, `bind:tokens`, and `bind:scope` keep those values in your state, and on iOS 26, `minimize` collapses the field into a toolbar button.

- The children of an `sn-search` show in place of the screen's content while the user is searching, and a child with a `completion` puts that text in the field when tapped. Render suggestions only when you have some, because any child hides the content.
- Scopes: `scopes` lists the buttons below the field, as strings or as `{ value, title }`, and `scope` is the one that's picked. `onscopechange` receives the scope the user picks, and `scopeactivation` (`automatic`, `onTextEntry`, or `onSearchPresentation`) sets when the buttons appear. SwiftUI keeps the scope when the user cancels, so reset it in `onpresentedchange` if your list should show everything again.
- Tokens: `tokens` are the chips in the field, as strings or as `{ id, label, symbol }`, and `suggestedtokens` lists tokens the user can add as suggestions. When the user picks one or deletes one, `ontokenschange` receives the new list. Give each token its own `id`, since when two tokens share one, the field shows only the first and debug builds print a warning.

```svelte
<script lang="ts">
  const fruits = ["Apple", "Apricot", "Banana", "Cherry"];
  let query = $state("");
  const matches = $derived(
    fruits.filter((fruit) => fruit.toLowerCase().includes(query.toLowerCase())),
  );
</script>

<sn-stack>
  <sn-screen title="Fruits">
    <sn-list>
      {#each matches as fruit (fruit)}
        <p>{fruit}</p>
      {/each}
      {#if matches.length === 0}
        <sn-empty variant="search" {query} />
      {/if}
    </sn-list>
    <sn-search bind:value={query} prompt="Search fruits"></sn-search>
  </sn-screen>
</sn-stack>
```
