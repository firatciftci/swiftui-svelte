# Navigation

Routes that are files, described in [Routing](routing.md), build the navigation stack for you. When you need to control the stack yourself, render a `navstack` directly. The first `screen` in a `navstack` is the root, and every `screen` after it is pushed on top, so you push a screen by rendering another one, usually from an `{#each}` over a state array. When the user taps the back button or swipes back, `onpop` receives the number of pushed screens that are left, and your app trims its array to match:

```svelte
<script lang="ts">
  let stack: Array<number> = $state([]);
</script>

<navstack onpop={(depth) => (stack.length = depth)}>
  <screen title="To-dos">
    <!-- a button that calls stack.push(todo.id) -->
  </screen>

  {#each stack as id, depth (depth)}
    <screen title={`To-do ${id}`}>
      <!-- the detail for todo id -->
    </screen>
  {/each}
</navstack>
```

Each pushed screen is a regular component, so it's mounted when it's pushed and destroyed when it's popped. Removing a screen from the array pops it with the usual animation.

## Links

A `navlink` is a row that pushes a screen. It has the chevron and the accessibility traits of a SwiftUI `NavigationLink`, which a `btn` doesn't have. Give each link a `value`, and bind the stack's `path` to an array in your state. Tapping a link adds its value to the end of the path, and going back with the back button or a swipe removes values from the end. Render a `screen` for each value in the path:

```svelte
<script lang="ts">
  const fruits = ["Apples", "Pears", "Plums"];
  let path: Array<string | number> = $state([]);
</script>

<navstack bind:path>
  <screen title="Fruits">
    <list>
      {#each fruits as fruit (fruit)}
        <navlink value={fruit}>{fruit}</navlink>
      {/each}
    </list>
  </screen>

  {#each path as fruit, depth (depth)}
    <screen title={String(fruit)}>
      <txt>{fruit} are in season.</txt>
    </screen>
  {/each}
</navstack>
```

The values in the path are strings or numbers, the same as a row's `tag`. A `navlink` without a `value` only runs its `onclick`, so it can push a screen the way a `btn` does. Outside a `navstack`, such as in a `navsplitview` sidebar, a `navlink` is a plain button.

## Search

A `searchable` inside a `screen` adds a search field to the navigation bar. `value` is the text in the field, `oninput` receives each change, and `onsubmit` fires when the user presses Search or picks a suggestion. `prompt` is the placeholder. Set `debounce` on the `searchable` to wait until the user stops typing before `oninput` runs, such as `debounce={300}` for a search that calls a server. Pressing Search or picking a suggestion sends the text right away. `placement` is `automatic`, `toolbar`, `sidebar`, or `navigationBarDrawer`. On iOS 26, the drawer stays hidden until the user scrolls down, so set `placement="navigationBarDrawer"` and `drawer="always"` to keep the field showing. `presented` is true while the user is searching, and `onpresentedchange` fires when they start or cancel a search. On iOS 26, `minimize` collapses the field into a toolbar button. `bind:value`, `bind:presented`, `bind:tokens`, and `bind:scope` keep those values in your state.

- **Suggestions.** The children of a `searchable` show in place of the screen's content while the user is searching. Give a child a `completion`, and tapping it puts that text in the field. Render suggestions only when you have some, because any child hides the content.
- **Scopes.** `scopes` lists the buttons below the field, as strings or as `{ value, title }`, and `scope` is the one that's picked. `onscopechange` receives the scope the user picks, and `scopeactivation` (`automatic`, `onTextEntry`, or `onSearchPresentation`) sets when the buttons appear. SwiftUI keeps the scope when the user cancels, so reset it in `onpresentedchange` if your list should show everything again.
- **Tokens.** `tokens` are the chips in the field, as strings or as `{ id, label, symbol }`. `suggestedtokens` lists tokens the user can add, shown as suggestions. When the user picks one or deletes one, `ontokenschange` receives the new list. Give each token its own `id`: when two tokens share one, the field shows only the first, and debug builds print a warning.

```svelte
<script lang="ts">
  const fruits = ["Apple", "Apricot", "Banana", "Cherry"];
  let query = $state("");
  const matches = $derived(
    fruits.filter((fruit) => fruit.toLowerCase().includes(query.toLowerCase())),
  );
</script>

<navstack>
  <screen title="Fruits">
    <list>
      {#each matches as fruit (fruit)}
        <txt>{fruit}</txt>
      {/each}
      {#if matches.length === 0}
        <contentunavailableview variant="search" {query} />
      {/if}
    </list>
    <searchable bind:value={query} prompt="Search fruits"></searchable>
  </screen>
</navstack>
```
