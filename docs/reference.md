# Element reference

This page lists every element and modifier in Svelte Native, with the type of each attribute and an example. A script generates it from the TSDoc in [`src/elements.ts`](../src/elements.ts) and the examples in [`example/src/catalog`](../example/src/catalog), which the example app shows in its Catalog tab. To change the page, edit those files and run `nr docs`.

Every element also takes the [modifiers](#modifiers), unless its entry says it doesn't.

Descriptions that end in _iOS-specific_ use iOS names or features, so a host for another platform might not support them.

- [Navigation](#navigation): [`sn-stack`](#sn-stack), [`sn-link`](#sn-link), [`sn-screen`](#sn-screen), [`sn-split`](#sn-split), [`sn-tabs`](#sn-tabs), [`sn-tab`](#sn-tab), [`sn-tab-group`](#sn-tab-group), [`ios:tab-accessory`](#ios:tab-accessory), [`ios:sidebar-bottom-bar`](#ios:sidebar-bottom-bar)
- [Toolbars and search](#toolbars-and-search): [`sn-toolbar`](#sn-toolbar), [`sn-toolbar-spacer`](#sn-toolbar-spacer), [`sn-search`](#sn-search)
- [Presentations](#presentations): [`dialog`](#dialog), [`sn-inspector`](#sn-inspector), [`sn-context-menu`](#sn-context-menu), [`sn-drag-image`](#sn-drag-image), [`ios:scene-accessory`](#ios:scene-accessory)
- [Stacks and grids](#stacks-and-grids): [`div`](#div), [`vstack`](#vstack), [`hstack`](#hstack), [`zstack`](#zstack), [`spacer`](#spacer), [`hr`](#hr), [`grid`](#grid), [`gridrow`](#gridrow), [`group`](#group), [`safeareabar`](#safeareabar), [`safeareainset`](#safeareainset), [`flowstack`](#flowstack), [`ios:arrangement`](#ios:arrangement), [`primary`](#primary), [`secondary`](#secondary)
- [Scrolling and lazy containers](#scrolling-and-lazy-containers): [`lazyvgrid`](#lazyvgrid), [`lazyhgrid`](#lazyhgrid)
- [Lists and forms](#lists-and-forms): [`sn-list`](#sn-list), [`sn-table`](#sn-table), [`sn-table-column`](#sn-table-column), [`sn-table-row`](#sn-table-row), [`sn-edit-button`](#sn-edit-button), [`sn-section`](#sn-section), [`sn-swipe-actions`](#sn-swipe-actions), [`sn-section-actions`](#sn-section-actions), [`form`](#form), [`fieldset`](#fieldset), [`details`](#details), [`label`](#label), [`sn-control-group`](#sn-control-group)
- [Text and images](#text-and-images): [`p`](#p), [`time`](#time), [`sn-timeline`](#sn-timeline), [`sn-icon`](#sn-icon), [`sn-label`](#sn-label), [`img`](#img), [`iframe`](#iframe), [`sn-empty`](#sn-empty)
- [Controls](#controls): [`button`](#button), [`a`](#a), [`sn-share`](#sn-share), [`sn-menu`](#sn-menu), [`ios:tip`](#ios:tip), [`input`](#input), [`progress`](#progress), [`meter`](#meter)
- [Text input](#text-input): [`textarea`](#textarea)
- [Pickers](#pickers): [`select`](#select), [`sn-date-picker`](#sn-date-picker)
- [Shapes](#shapes): [`rectangle`](#rectangle), [`roundedrectangle`](#roundedrectangle), [`unevenroundedrectangle`](#unevenroundedrectangle), [`circleshape`](#circleshape), [`ellipseshape`](#ellipseshape), [`capsule`](#capsule), [`pathshape`](#pathshape), [`canvasview`](#canvasview)
- [Layers and Liquid Glass](#layers-and-liquid-glass): [`background`](#background), [`overlay`](#overlay), [`maskview`](#maskview), [`ios:glass-effect`](#ios:glass-effect)
- [HTML and SVG](#html-and-svg)
- [Modifiers](#modifiers): [typography](#typography), [color and style](#color-and-style), [frame and layout](#frame-and-layout), [transforms and shapes](#transforms-and-shapes), [animation and transitions](#animation-and-transitions), [gestures](#gestures), [gesture composition](#gesture-composition), [drag and drop](#drag-and-drop), [hardware keyboards](#hardware-keyboards), [focus across fields](#focus-across-fields), [appearing, tasks, and size](#appearing-tasks-and-size), [accessibility](#accessibility), [grid cells](#grid-cells), [list rows](#list-rows), [environment and feedback](#environment-and-feedback), [liquid glass](#liquid-glass), [phases and keyframes](#phases-and-keyframes), [metal shaders](#metal-shaders), [popover tips](#popover-tips), [toolbar roles and customization](#toolbar-roles-and-customization), [search suggestions](#search-suggestions), [css](#css), [tailwind css](#tailwind-css), [tailwind native utilities](#tailwind-native-utilities)
- [Events](#events)
- [Value types](#value-types)

## Navigation

### `sn-stack`

A `NavigationStack`: the root of a navigation hierarchy, where each `sn-screen` after the first is pushed on top of the stack.

| Attribute             | Type                                                    | Description                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onpop`               | `(event: CustomEvent<number>) => void`                  | Runs when the user pops a screen, with the number of pushed screens that are left, so you can trim your state to match.                                                                                     |
| `path`                | `Array<string \| number>`                               | The values of the pushed screens, one for each `sn-screen` after the first. Render an `sn-screen` for each value. An `sn-link` with a `value` adds to the path, and going back removes values from the end. |
| `onpathchange`        | `(event: CustomEvent<Array<string \| number>>) => void` | Runs when an `sn-link` pushes a screen or the user goes back, with the new path.                                                                                                                            |
| `bind:path`           | `Array<string \| number>`                               | Keeps your state in sync with `path`, in both directions.                                                                                                                                                   |
| `columnwidth`         | `ColumnWidth`                                           | The width of the stack when it's a column of an `sn-split`, in points, or `{ min, ideal, max }`.                                                                                                            |
| `containerbackground` | `ShapeStyle`                                            | The `containerbackground` for every screen in the stack. An `sn-screen` with its own `containerbackground` uses that instead.                                                                               |

```svelte
<script lang="ts">
  const fruits = ["Apples", "Pears", "Plums"];
  let path: Array<string | number> = $state([]);
</script>

<sn-stack bind:path containerbackground="orange.gradient">
  <sn-screen title="Fruits">
    <sn-list scrollcontentbackground="hidden">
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

### `sn-link`

A link that adds its `value` to the `path` of the `sn-stack` around it. Outside a stack, it only runs `onclick`. For routes and web addresses, use `a`.

| Attribute | Type                                 | Description                                                                             |
| --------- | ------------------------------------ | --------------------------------------------------------------------------------------- |
| `value`   | `string \| number`                   | The value to add to the `path` of the `sn-stack` around the link when the user taps it. |
| `onclick` | `(event: CustomEvent<null>) => void` | Runs when the user taps the link.                                                       |

```svelte
<script lang="ts">
  const folders = ["Documents", "Photos", "Music"];
  let path: Array<string | number> = $state([]);
</script>

<sn-stack bind:path>
  <sn-screen title="Files">
    <sn-list>
      {#each folders as folder (folder)}
        <sn-link value={folder}>{folder}</sn-link>
      {/each}
    </sn-list>
  </sn-screen>
  {#each path as folder, depth (depth)}
    <sn-screen title={String(folder)}>
      {#if depth === 0}
        <sn-list>
          <sn-link value={`${folder} archive`}>Archive</sn-link>
        </sn-list>
      {:else}
        <p padding>
          Each link you follow adds a level to the path, so you can go as deep
          as you like.
        </p>
      {/if}
    </sn-screen>
  {/each}
</sn-stack>
```

### `sn-screen`

A screen in a navigation stack, a tab, or a split view column, with options for its title and bars.

| Attribute              | Type                                 | Description                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columnwidth`          | `ColumnWidth`                        | The width of the screen when it's a column of an `sn-split`, in points, or `{ min, ideal, max }`.                                                                                                                                                                                                                   |
| `title`                | `string`                             | The title in the navigation bar.                                                                                                                                                                                                                                                                                    |
| `subtitle`             | `string`                             | A line under the title, shown on iOS 26 and later.                                                                                                                                                                                                                                                                  |
| `titledisplaymode`     | `"automatic" \| "inline" \| "large"` | How the title is displayed: `automatic`, `inline`, or `large`.                                                                                                                                                                                                                                                      |
| `backbuttonhidden`     | `boolean`                            | Hides the back button.                                                                                                                                                                                                                                                                                              |
| `navbarvisibility`     | `BarVisibility`                      | Shows, hides, or automates the navigation bar: `visible`, `hidden`, or `automatic`.                                                                                                                                                                                                                                 |
| `tabbarvisibility`     | `BarVisibility`                      | Shows, hides, or automates the tab bar: `visible`, `hidden`, or `automatic`.                                                                                                                                                                                                                                        |
| `navbarbackground`     | `ShapeStyle`                         | Fills the navigation bar with a color or a material.                                                                                                                                                                                                                                                                |
| `containerbackground`  | `ShapeStyle`                         | Fills the navigation container behind the screen's content, including under the bars, with a color, a gradient, or a material, like SwiftUI's `containerBackground(_:for: .navigation)`. An `sn-list` or `form` draws its own background over it unless you set `scrollcontentbackground="hidden"` on it. iOS only. |
| `navigationtransition` | `NavigationTransition`               | How the screen or presentation appears. `{ zoom: id }` zooms it out of the element whose `matchedtransitionsource` is that ID, and back into that element when it goes away. iOS only. Other platforms use the standard transition.                                                                                 |

```svelte
<sn-stack>
  <sn-screen
    title="Library"
    subtitle="Three books"
    titledisplaymode="inline"
    navbarbackground="regularMaterial"
    containerbackground="mint.gradient"
  >
    <sn-list scrollcontentbackground="hidden">
      <p>The Iliad</p>
      <p>The Odyssey</p>
      <p>The Aeneid</p>
    </sn-list>
  </sn-screen>
</sn-stack>
```

### `sn-split`

A `NavigationSplitView`: a sidebar, content, and detail layout that collapses into a stack on iPhone.

| Attribute               | Type                                             | Description                                                                                                                  |
| ----------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `visibility`            | `SplitVisibility`                                | The visibility of the columns: `automatic`, `all`, `doubleColumn`, or `detailOnly`.                                          |
| `onvisibilitychange`    | `(event: CustomEvent<SplitVisibility>) => void`  | Runs when SwiftUI or the user changes the column visibility, with the new value.                                             |
| `bind:visibility`       | `SplitVisibility`                                | Keeps your state in sync with `visibility`, in both directions.                                                              |
| `compactcolumn`         | `SplitColumn`                                    | The column that shows on iPhone, where the columns collapse into a stack: `sidebar`, `content`, or `detail`. _iOS-specific._ |
| `oncompactcolumnchange` | `(event: CustomEvent<SplitColumn>) => void`      | Runs when the user goes back to another column on iPhone, with the column they went back to.                                 |
| `bind:compactcolumn`    | `SplitColumn`                                    | Keeps your state in sync with `compactcolumn`, in both directions.                                                           |
| `variant`               | `"automatic" \| "balanced" \| "prominentDetail"` | The split view style: `automatic`, `balanced`, or `prominentDetail`.                                                         |

```svelte
<script lang="ts">
  const folders = ["Inbox", "Drafts", "Sent"];
  let folder = $state<string | number | null>("Inbox");
</script>

<sn-split>
  <sn-screen title="Mail">
    <sn-list
      selection={folder}
      onselectionchange={({ detail: tag }) => (folder = tag)}
    >
      {#each folders as name (name)}
        <sn-label tag={name} title={name} icon="sf:folder" />
      {/each}
    </sn-list>
  </sn-screen>
  <sn-screen title={String(folder ?? "Mail")}>
    <p color="secondary">No messages</p>
  </sn-screen>
</sn-split>
```

### `sn-tabs`

A `TabView` that shows the `sn-tab` whose `value` matches `selection`.

| Attribute           | Type                                                          | Description                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `selection`         | `string \| number`                                            | The `value` of the selected tab. Without it, the first tab is selected.                                                                                                                                                                                                                                                                                                     |
| `onselectionchange` | `(event: CustomEvent<string \| number>) => void`              | Runs when the user switches tabs, with the `value` of the new tab.                                                                                                                                                                                                                                                                                                          |
| `bind:selection`    | `string \| number`                                            | Keeps your state in sync with `selection`, in both directions.                                                                                                                                                                                                                                                                                                              |
| `variant`           | `"automatic" \| "page" \| "sidebarAdaptable" \| "tabBarOnly"` | The tab view style: `automatic`, `page`, `sidebarAdaptable`, or `tabBarOnly`.                                                                                                                                                                                                                                                                                               |
| `indexdisplay`      | `BarVisibility`                                               | Shows page dots below the tabs when `variant` is `page`: `automatic`, `visible`, or `hidden`, or a boolean.                                                                                                                                                                                                                                                                 |
| `minimize`          | `"automatic" \| "never" \| "onScrollDown" \| "onScrollUp"`    | On iOS 26 and later, shrinks the tab bar while the user scrolls: `automatic`, `never`, `onScrollDown`, or `onScrollUp`.                                                                                                                                                                                                                                                     |
| `customizationid`   | `string`                                                      | Lets the user rearrange and hide tabs on iPad, where the sidebar shows an Edit button, and saves their choices under this ID. Give each tab a `value` so it keeps its place when you change your tabs.                                                                                                                                                                      |
| `defaultplacement`  | `"automatic" \| "tabBar" \| "sidebar"`                        | Where the tabs start when `variant` is `sidebarAdaptable`: `sidebar`, `tabBar`, or `automatic` to let the system decide. On iPad the user can still switch between the two. On iOS 27, macOS 27, and visionOS 27 and later, devices that show only one of the two use it to pick which one, though an iPhone in compact width keeps the tab bar and macOS has no `sidebar`. |

```svelte
<script lang="ts">
  const pages = ["Welcome", "Sync", "Done"];
  let page = $state<string | number>("Welcome");
</script>

<sn-tabs
  variant="page"
  indexdisplay="visible"
  selection={page}
  onselectionchange={({ detail: value }) => (page = value)}
  background="indigo"
>
  {#each pages as title (title)}
    <sn-tab {title} value={title}>
      <p font="largeTitle" weight="bold" color="white">{title}</p>
    </sn-tab>
  {/each}
</sn-tabs>
```

### `sn-tab`

A `Tab` that appears in the nearest `sn-tabs`.

| Attribute           | Type                                         | Description                                                                                                                                                                              |
| ------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`             | `string`                                     | The title of the tab.                                                                                                                                                                    |
| `icon`              | `IconName`                                   | The tab's icon, as an icon name such as `sf:house` or `lucide:house`. _iOS-specific._                                                                                                    |
| `value`             | `string \| number`                           | The value that `selection` and `onselectionchange` use for this tab. Without it, the tab's position, starting at 0, is used.                                                             |
| `badge`             | `string \| number`                           | A number or a short label shown on the tab. `0` or an empty string hides it.                                                                                                             |
| `role`              | `"search"`                                   | `search` makes this the search tab, which iOS 26 sets apart at the end of the tab bar.                                                                                                   |
| `defaultvisibility` | `"automatic" \| "visible" \| "hidden"`       | Whether the tab starts in the tab bar. `hidden` shows it only in the sidebar until the user adds it to the tab bar. _iOS-specific._                                                      |
| `customization`     | `"automatic" \| "reorderable" \| "disabled"` | What the user can change about the tab when the `sn-tabs` has a `customizationid`: `reorderable` lets them move it but not hide it, and `disabled` keeps it where it is. _iOS-specific._ |

```svelte
<script lang="ts">
  let unread = $state(5);
  let hasDrafts = $state(false);
</script>

<sn-tabs>
  {#if hasDrafts}
    <sn-tab title="Drafts" icon="sf:doc">
      <p color="secondary">No drafts</p>
    </sn-tab>
  {/if}
  <sn-tab title="Inbox" icon="sf:tray" badge={unread}>
    <button variant="bordered" onclick={() => (unread = 0)}
      >Mark all as read</button
    >
  </sn-tab>
  <sn-tab title="Archive" icon="lucide:archive">
    <vstack spacing={12}>
      <p color="secondary">Nothing archived</p>
      {#if !hasDrafts}
        <button variant="bordered" onclick={() => (hasDrafts = true)}>
          Add a Drafts tab
        </button>
      {/if}
    </vstack>
  </sn-tab>
  <sn-tab title="Search" icon="sf:magnifyingglass" role="search">
    <p color="secondary">Search your mail</p>
  </sn-tab>
</sn-tabs>
```

### `sn-tab-group`

A `TabSection` that groups `sn-tab` children under a heading.

| Attribute       | Type                                         | Description                                                                                                                                                                                  |
| --------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`         | `string`                                     | The title of the section. On iPad with `sidebarAdaptable`, it's a group in the sidebar.                                                                                                      |
| `customization` | `"automatic" \| "reorderable" \| "disabled"` | What the user can change about the section when the `sn-tabs` has a `customizationid`: `reorderable` lets them move it but not hide it, and `disabled` keeps it where it is. _iOS-specific._ |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let added = $state(0);
</script>

<sn-tabs
  variant="sidebarAdaptable"
  defaultplacement="sidebar"
  customizationid="catalog-tab-group"
>
  <sn-tab title="Home" icon="sf:house" value="home" customization="disabled">
    <p>Home</p>
    <p testid="collections-added" color="secondary">Added: {added}</p>
  </sn-tab>
  <sn-tab-group title="Collections">
    <sn-tab title="Favorites" icon="sf:star" value="favorites">
      <p>Favorites</p>
    </sn-tab>
    <sn-tab title="Recent" icon="sf:clock" value="recent">
      <p>Recent</p>
    </sn-tab>
    <sn-tab
      title="Archive"
      icon="sf:archivebox"
      value="archive"
      defaultvisibility="hidden"
    >
      <p>Archive</p>
    </sn-tab>
    <sn-section-actions>
      <button onclick={() => (added += 1)}>
        <sn-label title="New collection" icon="sf:plus"></sn-label>
      </button>
    </sn-section-actions>
  </sn-tab-group>
</sn-tabs>
```

### `ios:tab-accessory`

A `.tabViewBottomAccessory` on iOS 26: a bar above the tab bar, such as a now-playing control, that moves into the tab bar when the tab bar shrinks. Put it inside an `sn-tabs`. Its children are its content, and it shows for as long as it's rendered. _iOS-specific._

| Attribute           | Type                                                   | Description                                                                                                                                           |
| ------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onplacementchange` | `(event: CustomEvent<"expanded" \| "inline">) => void` | Runs with `expanded` when the accessory sits above the tab bar and with `inline` when it moves into the shrunken tab bar, so you can show less in it. |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let placement = $state<"expanded" | "inline" | null>(null);
  const tracks = Array.from({ length: 40 }, (_, index) => `Track ${index + 1}`);
</script>

<sn-tabs minimize="onScrollDown">
  <sn-tab title="Library" icon="sf:music.note.list">
    <sn-list>
      {#each tracks as track (track)}
        <p>{track}</p>
      {/each}
    </sn-list>
  </sn-tab>
  <sn-tab title="Radio" icon="sf:dot.radiowaves.left.and.right">
    <p color="secondary">Nothing on the radio</p>
  </sn-tab>
  <ios:tab-accessory
    onplacementchange={({ detail: value }) => (placement = value)}
  >
    <hstack spacing={8}>
      <sn-icon name="sf:play.fill" />
      <p>Track 1</p>
      {#if placement === "expanded"}
        <p color="secondary">The Catalog Band</p>
      {/if}
      <p testid="accessory-placement" font="caption" color="secondary">
        {placement ?? "unknown"}
      </p>
    </hstack>
  </ios:tab-accessory>
</sn-tabs>
```

### `ios:sidebar-bottom-bar`

A `.tabViewSidebarBottomBar`: content pinned to the bottom of an `sn-tabs`'s sidebar on iPad, such as an account button. Its children are its content.

This element has no attributes of its own.

This element doesn't take modifiers.

```svelte
<sn-tabs variant="sidebarAdaptable">
  <sn-tab title="Home" icon="sf:house">
    <p>Home</p>
  </sn-tab>
  <sn-tab title="Settings" icon="sf:gearshape">
    <p>Settings</p>
  </sn-tab>
  <ios:sidebar-bottom-bar>
    <sn-label title="Signed in as Sam" icon="sf:person.crop.circle" />
  </ios:sidebar-bottom-bar>
</sn-tabs>
```

## Toolbars and search

### `sn-toolbar`

A `.toolbar` whose children become toolbar items of the element it sits in, such as a screen, a dialog, or a section of a page. Put it next to an `input` with `placement="keyboard"` to show a bar above the keyboard while the field has focus.

| Attribute            | Type                             | Description                                                                                                                                            |
| -------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `placement`          | `ToolbarPlacement`               | Where the toolbar items go: `trailing` (the default), `leading`, `principal`, `bottom`, `keyboard`, or a semantic placement such as `primaryAction`.   |
| `visibilitypriority` | `"automatic" \| "low" \| "high"` | Which items stay in the bar when it can't fit them all, on iOS 27 and later: `high` items stay longest, and `low` items move into the More menu first. |
| `customizationid`    | `string`                         | Lets the user rearrange and remove the toolbar's items on iPad, and saves their choices under this ID. Give each item an `id`.                         |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let count = $state(0);
</script>

<vstack>
  <p font="largeTitle" weight="bold">{count}</p>
  <sn-toolbar>
    <button onclick={() => count++}>
      <sn-icon name="sf:plus" label="Add one" />
    </button>
  </sn-toolbar>
  <sn-toolbar placement="bottom">
    <button onclick={() => (count = 0)}>Reset</button>
  </sn-toolbar>
  <input placeholder="Toolbar above the keyboard" value="" oninput={() => {}} />
  <sn-toolbar placement="keyboard">
    <spacer />
    <button>Done</button>
  </sn-toolbar>
</vstack>
```

### `sn-toolbar-spacer`

A `ToolbarSpacer` that separates toolbar items on iOS 26 and later.

| Attribute   | Type                    | Description                                                                                                  |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| `placement` | `ToolbarPlacement`      | The placement of the toolbar that the spacer sits in. Use the same placement as the toolbar items around it. |
| `variant`   | `"flexible" \| "fixed"` | `flexible` pushes the items apart, and `fixed` leaves a fixed gap between them.                              |

This element doesn't take modifiers.

```svelte
<vstack>
  <p color="secondary">The bottom toolbar has two groups.</p>
  <sn-toolbar placement="bottom">
    <button><sn-icon name="sf:square.and.arrow.up" label="Share" /></button>
  </sn-toolbar>
  <sn-toolbar-spacer placement="bottom" />
  <sn-toolbar placement="bottom">
    <button><sn-icon name="sf:heart" label="Like" /></button>
    <button><sn-icon name="sf:bookmark" label="Save" /></button>
  </sn-toolbar>
</vstack>
```

### `sn-search`

An `sn-search` search field, added to the navigation bar of the nearest screen.

| Attribute           | Type                                                             | Description                                                                                                                                                                                                                              |
| ------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`             | `string`                                                         | The text in the search field.                                                                                                                                                                                                            |
| `debounce`          | `number`                                                         | Milliseconds to wait after the user stops typing before `oninput` runs, such as `300` for a search that calls a server. Defaults to 0, which runs it on every change. Pressing Search or picking a suggestion sends the text right away. |
| `oninput`           | `(event: CustomEvent<string>) => void`                           | Runs with the new text on each change, or after the `debounce` delay.                                                                                                                                                                    |
| `bind:value`        | `string`                                                         | Keeps your state in sync with `value`, in both directions.                                                                                                                                                                               |
| `onsubmit`          | `(event: CustomEvent<null>) => void`                             | Runs when the user presses Search or picks a suggestion.                                                                                                                                                                                 |
| `prompt`            | `string`                                                         | The placeholder text of the search field.                                                                                                                                                                                                |
| `placement`         | `"automatic" \| "toolbar" \| "sidebar" \| "navigationBarDrawer"` | Where the search field appears: `automatic`, `sn-toolbar`, `sidebar`, or `navigationBarDrawer`.                                                                                                                                          |
| `drawer`            | `"automatic" \| "always"`                                        | In the `navigationBarDrawer` placement, `always` keeps the field showing on iOS 26 and later. `automatic` lets it hide until the user scrolls down.                                                                                      |
| `presented`         | `boolean`                                                        | Whether the user is searching, such as after tapping the field.                                                                                                                                                                          |
| `onpresentedchange` | `(event: CustomEvent<boolean>) => void`                          | Runs when the user starts or cancels a search, with the new `presented` value.                                                                                                                                                           |
| `bind:presented`    | `boolean`                                                        | Keeps your state in sync with `presented`, in both directions.                                                                                                                                                                           |
| `tokens`            | `Array<SearchToken>`                                             | The tokens in the search field.                                                                                                                                                                                                          |
| `ontokenschange`    | `(event: CustomEvent<Array<SearchToken>>) => void`               | Runs when the user adds or removes a token, with the new list of tokens.                                                                                                                                                                 |
| `bind:tokens`       | `Array<SearchToken>`                                             | Keeps your state in sync with `tokens`, in both directions.                                                                                                                                                                              |
| `suggestedtokens`   | `Array<SearchToken>`                                             | Tokens the user can add, shown as suggestions.                                                                                                                                                                                           |
| `scopes`            | `Array<SearchScope>`                                             | The scope buttons shown below the search field.                                                                                                                                                                                          |
| `scope`             | `string`                                                         | The `value` of the selected scope.                                                                                                                                                                                                       |
| `onscopechange`     | `(event: CustomEvent<string>) => void`                           | Runs when the user picks a scope, with the scope's value.                                                                                                                                                                                |
| `bind:scope`        | `string`                                                         | Keeps your state in sync with `scope`, in both directions.                                                                                                                                                                               |
| `scopeactivation`   | `"automatic" \| "onTextEntry" \| "onSearchPresentation"`         | When the scope buttons appear: `automatic`, `onTextEntry`, or `onSearchPresentation`.                                                                                                                                                    |
| `minimize`          | `"automatic" \| "always"`                                        | On iOS 26 and later, `always` collapses the search field into a toolbar button. Defaults to `automatic`, which lets the system decide.                                                                                                   |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  const fruits = ["Apple", "Banana", "Cherry", "Grape", "Mango", "Peach"];
  let query = $state("");
  let searches = $state(0);
  const matches = $derived(
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
</script>

<sn-list>
  <p testid="search-count">Searches: {searches}</p>
  {#each matches as fruit (fruit)}
    <p>{fruit}</p>
  {/each}
  {#if matches.length === 0}
    <sn-empty variant="search" {query} />
  {/if}
</sn-list>
<sn-search
  value={query}
  debounce={1000}
  oninput={({ detail: value }) => {
    query = value;
    searches += 1;
  }}
  prompt="Fruits"
></sn-search>
```

## Presentations

### `dialog`

A `dialog` that the nearest screen, tab, or dialog presents while it has `open`, shown as a sheet unless `presentation` or `role` picks another style. `showModal()` and `close()` on its handle open and close it, and when the user dismisses it, it fires `cancel` and then `close`, the same as in the browser.

| Attribute                | Type                                                                 | Description                                                                                                                                                                                                                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `detents`                | `Array<Detent>`                                                      | The heights the user can drag the presentation to: `medium`, `large`, `{ fraction }` such as `{ fraction: 0.25 }`, or `{ points }` such as `{ points: 300 }`. Defaults to `large`. _iOS-specific._                                                                                                                             |
| `dragindicator`          | `BarVisibility`                                                      | Shows the drag handle at the top: `visible`, `hidden`, or `automatic`, or a boolean. _iOS-specific._                                                                                                                                                                                                                           |
| `closedby`               | `"any" \| "closerequest" \| "none"`                                  | Sets how the user can close the presentation: `any` or `closerequest` lets them swipe it away or tap outside it, while `none` keeps it open until your code closes it.                                                                                                                                                         |
| `backgroundinteraction`  | `boolean \| "automatic" \| "enabled" \| "disabled" \| Detent`        | Whether the user can use the content behind the presentation: `true`, `false`, or a detent such as `{ fraction: 0.25 }` to allow it only up to that height.                                                                                                                                                                    |
| `cornerradius`           | `number`                                                             | The corner radius of the presentation in points.                                                                                                                                                                                                                                                                               |
| `contentinteraction`     | `"automatic" \| "resizes" \| "scrolls"`                              | What a swipe on the presentation's scrollable content does when the presentation has more than one detent: `resizes` grows or shrinks the presentation first, and `scrolls` scrolls the content. Defaults to `automatic`.                                                                                                      |
| `presentationbackground` | `ShapeStyle \| "clear" \| { glass?: "regular" \| "clear"; }`         | The background behind the content: a color, material, or gradient, `clear` for none, or `{ glass }` for a Liquid Glass background (`regular` or `clear` on iOS 26, and a material before that). _iOS-specific._                                                                                                                |
| `open`                   | `boolean`                                                            | Whether the dialog is presented.                                                                                                                                                                                                                                                                                               |
| `bind:open`              | `boolean`                                                            | Keeps your state in sync with `open`, in both directions.                                                                                                                                                                                                                                                                      |
| `presentation`           | `"sheet" \| "full-screen" \| "popover"`                              | How the dialog appears: `sheet` is the default, `full-screen` gives a cover over the whole screen, or `popover` gives a popover anchored to the element it's inside, and with `role="alertdialog"`, `sheet` shows an action sheet anchored the same way.                                                                       |
| `role`                   | `"dialog" \| "alertdialog"`                                          | `alertdialog` shows the dialog as an alert, with its first heading as the title, its `p` children as the message, `input` children with a text `type` as fields to type in, and `button` children as its actions, with any action closing it. Add `presentation="sheet"` to show an action sheet instead, which has no fields. |
| `confirmdismiss`         | `boolean`                                                            | Asks your code first when the user swipes the dialog away or taps outside it: the dialog stays open and fires `cancel`, and it closes unless your handler calls `preventDefault()`, which lets the handler open an alert that asks whether to discard changes. Set it only while there are unsaved changes.                    |
| `sizing`                 | `"automatic" \| "page" \| "form" \| "fitted"`                        | How big the sheet is on iPad and Mac: `page` for roughly the size of a page, `form` for a smaller size that fits a form, `fitted` for the size of its content, or `automatic`. On iPhone, a sheet always fills the width of the screen.                                                                                        |
| `navigationtransition`   | `NavigationTransition`                                               | How the screen or presentation appears. `{ zoom: id }` zooms it out of the element whose `matchedtransitionsource` is that ID, and back into that element when it goes away. iOS only. Other platforms use the standard transition.                                                                                            |
| `arrowedge`              | `Edge`                                                               | The edge of the anchor that the arrow points from: `top`, `bottom`, `leading`, or `trailing`.                                                                                                                                                                                                                                  |
| `adaptation`             | `"automatic" \| "none" \| "popover" \| "sheet" \| "fullScreenCover"` | How the popover adapts on iPhone, where it opens as a sheet by default: `automatic`, `none`, `popover`, `sheet`, or `fullScreenCover`. _iOS-specific._                                                                                                                                                                         |
| `ontoggle`               | `EventHandler<ToggleEvent, DialogElement>`                           | Runs when the dialog opens or closes, with the new value in `currentTarget.open`.                                                                                                                                                                                                                                              |
| `oncancel`               | `EventHandler<Event, DialogElement>`                                 | This runs when the user dismisses the dialog, or when your code calls `requestClose()`, before it closes. Calling `preventDefault()` keeps it open only for `requestClose()`, or for a dialog that has `confirmdismiss`, because a swipe without `confirmdismiss` has already dismissed it.                                    |
| `onclose`                | `EventHandler<Event, DialogElement>`                                 | Runs after the dialog closes, whether the user dismissed it or your code called `close()`.                                                                                                                                                                                                                                     |

```svelte
<script lang="ts">
  let sheet = $state(false);
  let cover = $state(false);
  let popover = $state(false);
  let clearing = $state(false);
  let cleared = $state(false);
  let renaming = $state(false);
  let album = $state("Lisbon");
  let draft = $state("");
  let choosing = $state(false);
  let source = $state("nothing yet");
  let writing = $state(false);
  let note = $state("Buy milk");
  let asking = $state(false);
  let outcome = $state("none");
</script>

<vstack spacing={12}>
  <button variant="bordered" onclick={() => (sheet = true)}>
    Show the sheet
  </button>
  <button variant="bordered" onclick={() => (cover = true)}>
    Show the cover
  </button>
  <button variant="bordered" onclick={() => (popover = true)}>
    What's new?
    <dialog
      bind:open={popover}
      presentation="popover"
      adaptation="popover"
      arrowedge="top"
    >
      <p padding width={240}>Popovers point at the button that opens them.</p>
    </dialog>
  </button>
  <button
    variant="bordered"
    role="destructive"
    onclick={() => (clearing = true)}
  >
    Clear history
  </button>
  {#if cleared}
    <p color="secondary">History cleared</p>
  {/if}
  <button
    variant="bordered"
    onclick={() => {
      draft = album;
      renaming = true;
    }}
  >
    Rename album
  </button>
  <p color="secondary" testid="album-name">Album: {album}</p>
  <button variant="bordered" onclick={() => (choosing = true)}>
    Change the photo
    <dialog bind:open={choosing} role="alertdialog" presentation="sheet">
      <h2>Change the photo</h2>
      <button onclick={() => (source = "the camera")}>Take a photo</button>
      <button onclick={() => (source = "the library")}>
        Choose from the library
      </button>
      <button role="cancel">Cancel</button>
    </dialog>
  </button>
  <p color="secondary">Picked {source}</p>
  <button variant="bordered" onclick={() => (writing = true)}>
    Write a note
  </button>
  <p testid="draft-outcome" color="secondary">{outcome}</p>
</vstack>

<dialog
  bind:open={sheet}
  detents={["medium", "large"]}
  dragindicator="visible"
  presentationbackground={{ glass: "regular" }}
>
  <vstack spacing={12} padding>
    <p font="title2" weight="semibold">A sheet</p>
    <p color="secondary">Drag it up, or swipe it away.</p>
    <button onclick={() => (sheet = false)}>Done</button>
  </vstack>
</dialog>

<dialog
  bind:open={cover}
  presentation="full-screen"
  closedby="none"
  presentationbackground="clear"
>
  <vstack spacing={16} padding>
    <p font="title2" weight="semibold">A full-screen cover</p>
    <button variant="prominent" onclick={() => (cover = false)}>Close</button>
  </vstack>
</dialog>

<dialog bind:open={clearing} role="alertdialog">
  <h2>Clear your history?</h2>
  <p>This can't be undone.</p>
  <button role="cancel">Cancel</button>
  <button role="destructive" onclick={() => (cleared = true)}>Clear</button>
</dialog>

<dialog bind:open={renaming} role="alertdialog">
  <h2>Rename the album</h2>
  <input placeholder="Album name" bind:value={draft} />
  <button role="cancel">Cancel</button>
  <button onclick={() => (album = draft)}>Rename</button>
</dialog>

<dialog
  bind:open={writing}
  detents={["medium", "large"]}
  sizing="form"
  contentinteraction="scrolls"
  confirmdismiss={note !== ""}
  oncancel={(event) => {
    if (note === "") return;
    event.preventDefault();
    asking = true;
  }}
>
  <sn-stack>
    <sn-screen title="New note">
      <form>
        <sn-section>
          <input testid="draft-field" placeholder="Note" bind:value={note} />
          <p color="secondary">
            Swipe the sheet down while the note has text in it.
          </p>
        </sn-section>
        <sn-section>
          {#each Array.from({ length: 20 }, (_, index) => index + 1) as line (line)}
            <p>Line {line}</p>
          {/each}
        </sn-section>
      </form>
    </sn-screen>
  </sn-stack>
  <dialog bind:open={asking} role="alertdialog" presentation="sheet">
    <h2>Discard this note?</h2>
    <p>The note hasn't been saved.</p>
    <button
      role="destructive"
      onclick={() => {
        note = "";
        outcome = "discarded";
        writing = false;
      }}
    >
      Discard
    </button>
    <button role="cancel" onclick={() => (outcome = "kept")}>
      Keep editing
    </button>
  </dialog>
</dialog>
```

### `sn-inspector`

An `.inspector` shown as a column beside the content on iPad and as a sheet on iPhone, for as long as it's rendered.

| Attribute                | Type                                                          | Description                                                                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `detents`                | `Array<Detent>`                                               | The heights the user can drag the presentation to: `medium`, `large`, `{ fraction }` such as `{ fraction: 0.25 }`, or `{ points }` such as `{ points: 300 }`. Defaults to `large`. _iOS-specific._                        |
| `dragindicator`          | `BarVisibility`                                               | Shows the drag handle at the top: `visible`, `hidden`, or `automatic`, or a boolean. _iOS-specific._                                                                                                                      |
| `closedby`               | `"any" \| "closerequest" \| "none"`                           | Sets how the user can close the presentation: `any` or `closerequest` lets them swipe it away or tap outside it, while `none` keeps it open until your code closes it.                                                    |
| `backgroundinteraction`  | `boolean \| "automatic" \| "enabled" \| "disabled" \| Detent` | Whether the user can use the content behind the presentation: `true`, `false`, or a detent such as `{ fraction: 0.25 }` to allow it only up to that height.                                                               |
| `cornerradius`           | `number`                                                      | The corner radius of the presentation in points.                                                                                                                                                                          |
| `contentinteraction`     | `"automatic" \| "resizes" \| "scrolls"`                       | What a swipe on the presentation's scrollable content does when the presentation has more than one detent: `resizes` grows or shrinks the presentation first, and `scrolls` scrolls the content. Defaults to `automatic`. |
| `presentationbackground` | `ShapeStyle \| "clear" \| { glass?: "regular" \| "clear"; }`  | The background behind the content: a color, material, or gradient, `clear` for none, or `{ glass }` for a Liquid Glass background (`regular` or `clear` on iOS 26, and a material before that). _iOS-specific._           |
| `columnwidth`            | `ColumnWidth`                                                 | The width of the inspector column on iPad, in points, or `{ min, ideal, max }`.                                                                                                                                           |
| `onpresentedchange`      | `(event: CustomEvent<boolean>) => void`                       | Runs with `false` when the user dismisses the inspector, so you can update your state.                                                                                                                                    |
| `bind:presented`         | `boolean`                                                     | Presents the inspector while the bound value is true, and sets the value to false when the user dismisses it.                                                                                                             |

```svelte
<script lang="ts">
  let open = $state(false);
</script>

<button variant="bordered" onclick={() => (open = !open)}
  >Show the inspector</button
>
{#if open}
  <sn-inspector
    columnwidth={{ min: 240, ideal: 300 }}
    detents={["medium", "large"]}
    onpresentedchange={() => (open = false)}
  >
    <form>
      <label>Kind <output>PNG image</output></label>
      <label>Size <output>2.4 MB</output></label>
    </form>
  </sn-inspector>
{/if}
```

### `sn-context-menu`

A `.contextMenu` that opens its children as a menu when the user touches and holds the element that contains it (or right-clicks it on the Mac). A child with `slot="preview"` is shown above the menu in place of the element, and on the web the menu opens on the element's `contextmenu` event.

This element has no attributes of its own.

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let pinned = $state(false);
  let opened = $state("Nothing opened yet");
</script>

<vstack spacing={16} padding alignment="leading">
  <hstack
    spacing={8}
    padding
    background="secondarySystemBackground"
    radius={12}
  >
    <sn-icon name={pinned ? "sf:pin.fill" : "sf:doc"} color="accent" />
    <p testid="report">Quarterly report</p>
    <sn-context-menu>
      <button onclick={() => (pinned = !pinned)}>
        <sn-label title={pinned ? "Unpin" : "Pin"} icon="sf:pin" />
      </button>
      <hr />
      <button role="destructive">
        <sn-label title="Delete" icon="sf:trash" />
      </button>
    </sn-context-menu>
  </hstack>
  <vstack
    testid="photo"
    padding
    background="secondarySystemBackground"
    radius={12}
  >
    <p>Touch and hold for a preview</p>
    <sn-context-menu>
      <button onclick={() => (opened = "Opened Beach.jpg")}>
        <sn-label title="Open" icon="sf:arrow.up.forward.app" />
      </button>
      <vstack slot="preview" spacing={8} padding={24} width={260}>
        <sn-icon name="sf:photo" font="largeTitle" color="accent" />
        <p font="headline">Beach.jpg</p>
      </vstack>
    </sn-context-menu>
  </vstack>
  <p testid="menu-status">{pinned ? "Pinned" : "Not pinned"}, {opened}</p>
</vstack>
```

### `sn-drag-image`

Its children are drawn under the finger in place of its parent, which has `draggable`, while the user drags the parent, and on the web it's passed to `dataTransfer.setDragImage()` when the drag starts.

This element has no attributes of its own.

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let moved = $state("Drag the ticket onto the board");
</script>

<vstack spacing={16} padding alignment="leading">
  <hstack
    testid="ticket"
    a11ychildren="combine"
    spacing={8}
    padding
    background="orange"
    radius={8}
    draggable="true"
    ondragstart={(event) =>
      event.dataTransfer?.setData("text/plain", "Ticket 42")}
  >
    <sn-icon name="sf:ticket" />
    <p>Ticket 42</p>
    <sn-drag-image>
      <sn-label
        title="Moving ticket 42"
        icon="sf:arrow.up.and.down.and.arrow.left.and.right"
        padding
        background="yellow"
        radius={16}
      />
    </sn-drag-image>
  </hstack>
  <vstack
    padding
    maxwidth="infinity"
    minheight={120}
    background="secondarySystemBackground"
    radius={12}
    ondrop={(event) =>
      (moved = `Moved ${event.dataTransfer?.getData("text/plain") ?? ""} to the board`)}
  >
    <p testid="board-status">{moved}</p>
  </vstack>
</vstack>
```

### `ios:scene-accessory`

A `.sceneAccessory`: content the system can show outside the app's window, on an external display (`external`) or while the app is capturing from the camera (`camera`). Put it inside any element, and its children become its content. The system decides when to show it, so the app must work without it. iOS 27 and later, and iOS 27.1 for `camera`. _iOS-specific._

| Attribute              | Type                                    | Description                                                                                                                                                                                                                |
| ---------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant`              | `"external" \| "camera"`                | `external` shows non-interactive content on an external display or over AirPlay. `camera` shows content the user can interact with while the app captures from the camera, such as a teleprompter. Defaults to `external`. |
| `enabled`              | `boolean`                               | Whether the system may show the accessory when it's available. Defaults to `true`.                                                                                                                                         |
| `onenabledchange`      | `(event: CustomEvent<boolean>) => void` | Runs with the new value when the system turns the accessory on or off.                                                                                                                                                     |
| `bind:enabled`         | `boolean`                               | Keeps your state in sync with `enabled`, in both directions.                                                                                                                                                               |
| `onavailabilitychange` | `(event: CustomEvent<boolean>) => void` | Runs with `true` when the system can show the accessory, such as when an external display connects, and with `false` when it no longer can.                                                                                |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let isEnabled = $state(true);
  let isAvailable = $state(false);
</script>

<vstack spacing={16} padding>
  <p>When an external display connects, the system can show this card on it.</p>
  <p testid="accessory-availability" color="secondary">
    {isAvailable
      ? "An external display is connected."
      : "No external display is connected."}
  </p>
  <label
    ><input
      type="checkbox"
      testid="accessory-enabled"
      bind:checked={isEnabled}
    />Show on the external display</label
  >
  <ios:scene-accessory
    bind:enabled={isEnabled}
    onavailabilitychange={({ detail: available }) => (isAvailable = available)}
  >
    <vstack padding background="indigo">
      <p testid="accessory-content" font="largeTitle" color="white">
        Up next: Quarterly review
      </p>
    </vstack>
  </ios:scene-accessory>
</vstack>
```

## Stacks and grids

### `div`

A CSS box that lays out its children with block, flexbox, or grid layout, based on its classes and `style`, the same way a browser does. With `overflow-y-auto`, `overflow-x-auto`, `overflow-auto`, or `overflow-scroll`, or the same `overflow` in `style`, it scrolls its children like a SwiftUI `ScrollView`, along each axis that scrolls. Its size, border, background, and margin then belong to the scroll container, and its padding and the layout of its children belong to the content that scrolls. When its parent isn't a CSS box, a box that scrolls vertically fills the height it's offered, unless it has a height or a maximum height. The scrolling attributes, such as `indicators`, `snap`, and `onscroll`, only take effect while it scrolls. The sectioning elements `section`, `header`, `footer`, `nav`, `main`, `article`, and `aside` render as the same CSS box as `div`.

| Attribute          | Type                                                            | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `indicators`       | `boolean \| "automatic" \| "visible" \| "hidden" \| "never"`    | Whether the scroll indicators show: `automatic`, `visible`, `hidden`, or `never`, or a boolean where `false` hides them. `hidden` hides them where the system allows it, and `never` hides them even where the system would otherwise show them.                                                                                                                                                                                                                                                                                                                                                                                                   |
| `bounce`           | `"automatic" \| "always" \| "basedOnSize"`                      | When the content bounces past its edges: `automatic`, `always`, or `basedOnSize`, which bounces only when the content is larger than the view.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `anchor`           | `UnitPointName`                                                 | The point the scroll starts at, as a unit point such as `bottom`, which suits a chat.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `onscroll`         | `(event: CustomEvent<ScrollGeometry>) => void`                  | Runs as the content scrolls, with the scroll position and sizes in points, at most 30 times a second and always for the final position. To change how an element looks as it scrolls, use `scrolltransition` or `parallax`, which run in Swift on every frame.                                                                                                                                                                                                                                                                                                                                                                                     |
| `onrefresh`        | `(event: CustomEvent<AbortSignal>) => Promise<unknown> \| void` | Runs when the user pulls to refresh. If it returns a promise, the spinner stays until the promise settles. The signal aborts when the view goes away before the refresh finishes, so pass it to `fetch` to cancel the request.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `scrolldisabled`   | `boolean`                                                       | Stops the content from scrolling, and keeps it in place.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `scrollid`         | `string \| number \| null`                                      | The `tag` of the row at the top of the scrolled content, or `null` when no tagged row is there. Set it to scroll that row to the top. Rows are the tagged children of a scrolling `div` or the rows of an `sn-list`.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `bind:scrollid`    | `string \| number \| null`                                      | Keeps your state in sync with `scrollid`, in both directions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `onscrollidchange` | `(event: CustomEvent<string \| number \| null>) => void`        | Runs with the `tag` of the row at the top when the user scrolls a different row there, or with `null` when no tagged row is there.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onscrollphase`    | `(event: CustomEvent<ScrollPhaseValue>) => void`                | Runs when the scroll phase changes, with `phase`: `idle`, `tracking` (a finger is on the content), `interacting`, `decelerating`, or `animating`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `snap`             | `"paging" \| "view"`                                            | Stops a scrolling box at each screen-sized page when set to `paging`, or at the start of each of its children when set to `view`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `lazy`             | `boolean`                                                       | Creates the children of a scrolling box only as they scroll into view, the way SwiftUI's `LazyVStack` and `LazyHStack` do. The build turns it on for a box that scrolls on one axis when its children come from an `{#each}` over a list it can't count, or over more than 20 items; set `lazy` if you want it on for a shorter list, or `lazy={false}` if you want every child built up front. A lazy box stacks its children along the axis it scrolls, with the gap between them, its padding, and `items-*` for their alignment across that axis, and it keeps a `sticky` header or footer of an `sn-section` on screen while its rows scroll. |
| `container`        | `string`                                                        | Makes the element a size container for container variants such as `@sm:`, which compare the width of its content box. An empty string is the unnamed container, and any other value names it. The `@container` class sets an empty string, and `@container/name` sets `name`.                                                                                                                                                                                                                                                                                                                                                                      |

```svelte
<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  const tiles = ["One", "Two", "Three"];
  const colors = [
    "red",
    "orange",
    "yellow",
    "green",
    "blue",
    "purple",
  ] as const;
  let isRow = $state(false);
  let created = $state(0);
  let offset = $state(0);
  let column = $state<HTMLElement | null>(null);
  let locked = $state(false);
  let phase = $state("idle");
  let lastShown = $state(0);
  let topRow: string | number | null = $state(null);
  const letters = ["A", "B", "C", "D"];
  const numbers = Array.from({ length: 12 }, (_, index) => index + 1);
  const cards = Array.from({ length: 50 }, (_, index) => index + 1);
</script>

<article class="flex flex-col gap-3">
  <header class="flex items-center gap-2">
    <div class="size-8 shrink-0 rounded-full bg-blue-500"></div>
    <p class="grow font-semibold">Ada Lovelace</p>
    <p class="text-gray-500">1815</p>
  </header>
  <section class="grid grid-cols-3 gap-2">
    <div class="col-span-full rounded-md bg-gray-200 p-2">
      <p>Analyst</p>
    </div>
    <div class="rounded-md bg-gray-200 p-2"><p>Poet</p></div>
    <div class="col-span-2 rounded-md bg-gray-200 p-2">
      <p>Mathematician</p>
    </div>
  </section>
  <div class="@container flex flex-col gap-2">
    <div class="flex flex-col gap-2 @sm:flex-row">
      <button variant="bordered">Save the draft</button>
      <button variant="prominent">Publish it now</button>
    </div>
    <p class="text-sm text-gray-500">
      The buttons sit side by side when their container is at least 384 points
      wide.
    </p>
  </div>
  <div class="flex flex-col items-start gap-2">
    <button
      variant="bordered"
      onclick={() => withAnimation(() => (isRow = !isRow), "bouncy")}
      >Switch layout</button
    >
    <div class={isRow ? "flex gap-3" : "flex flex-col gap-3"}>
      {#each tiles as tile (tile)}
        <p
          class="size-16 rounded-lg bg-indigo-500 p-2 text-white"
          testid="tile-{tile}"
          onappear={() => created++}
        >
          {tile}
        </p>
      {/each}
    </div>
    <p class="text-gray-500" testid="tiles-created">
      Tiles created: {created}
    </p>
  </div>
  <div
    class="flex gap-3 overflow-x-auto"
    snap="view"
    indicators={false}
    safeareapadding={{ horizontal: 16 }}
    onscroll={({ detail: scroll }) => (offset = Math.round(scroll.x))}
  >
    {#each colors as color (color)}
      <roundedrectangle
        fill={color}
        width={220}
        height={140}
        cornerradius={20}
      />
    {/each}
  </div>
  <p font="caption" color="secondary">Scrolled {offset} points</p>
  <div class="flex gap-3">
    <button
      variant="bordered"
      onclick={() => column?.scrollTo({ top: 0, behavior: "smooth" })}
      >Top</button
    >
    <button variant="bordered" onclick={() => column?.scrollTo({ top: 400 })}
      >Offset 400</button
    >
    <button variant="bordered" onclick={() => (locked = !locked)}>
      {locked ? "Unlock" : "Lock"}
    </button>
  </div>
  <div class="flex items-center gap-3">
    <button variant="bordered" onclick={() => (topRow = 15)}>Show row 15</button
    >
    <p testid="scroll-top" font="caption" color="secondary">
      Top row: {topRow ?? "none"}
    </p>
  </div>
  <div
    bind:this={column}
    class="flex h-40 flex-col gap-2 overflow-y-auto p-4"
    testid="rows"
    bind:scrollid={topRow}
    scrolldisabled={locked}
    onscrollphase={({ detail: event }) => (phase = event.phase)}
  >
    {#each Array.from({ length: 20 }, (_, index) => index + 1) as row (row)}
      <p
        tag={row}
        padding
        background="secondarySystemBackground"
        radius={8}
        onscrollvisibility={({ detail: event }) => {
          if (event.visible) lastShown = row;
        }}
      >
        Row {row}
      </p>
    {/each}
  </div>
  <p font="caption" color="secondary">
    Phase: {phase}. Last row shown: {lastShown}.
  </p>
  <div class="flex gap-3 overflow-x-auto p-4" indicators={false}>
    {#each cards as card (card)}
      <div
        class="flex size-24 items-center justify-center rounded-2xl bg-orange-500"
        testid="card-{card}"
      >
        <p class="text-2xl font-bold text-white">{card}</p>
      </div>
    {/each}
  </div>
  <div class="flex h-60 flex-col gap-2 overflow-y-auto" lazy testid="letters">
    {#each letters as letter (letter)}
      <sn-section>
        <header class="sticky top-0">
          <p
            font="headline"
            padding={8}
            maxwidth="infinity"
            framealignment="leading"
            background="bar"
          >
            {letter}
          </p>
        </header>
        {#each numbers as number (number)}
          <p class="px-2">{letter}{number}</p>
        {/each}
      </sn-section>
    {/each}
  </div>
</article>
```

### `vstack`

A `VStack`: lays out its children in a vertical column.

| Attribute   | Type                  | Description                                                                           |
| ----------- | --------------------- | ------------------------------------------------------------------------------------- |
| `spacing`   | `number`              | The space between children, in points. Leave it out for SwiftUI's default spacing.    |
| `alignment` | `HorizontalAlignment` | The horizontal alignment of the children, such as `leading`, `center`, or `trailing`. |

```svelte
<vstack alignment="leading" spacing={4}>
  <p font="headline">Ada Lovelace</p>
  <p color="secondary">Mathematician</p>
</vstack>
```

### `hstack`

An `HStack`: lays out its children in a horizontal row.

| Attribute   | Type                | Description                                                                                                    |
| ----------- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `spacing`   | `number`            | The space between children, in points. Leave it out for SwiftUI's default spacing.                             |
| `alignment` | `VerticalAlignment` | The vertical alignment of the children: `top`, `center`, `bottom`, `firstTextBaseline`, or `lastTextBaseline`. |

```svelte
<hstack alignment="firstTextBaseline" spacing={8}>
  <p font="largeTitle" weight="bold">72°</p>
  <p color="secondary">Sunny</p>
</hstack>
```

### `zstack`

A `ZStack`: layers its children on top of each other.

| Attribute   | Type             | Description                                                                                                |
| ----------- | ---------------- | ---------------------------------------------------------------------------------------------------------- |
| `alignment` | `LayerAlignment` | The alignment of the children on both axes, such as `center`, `topLeading`, or `leadingFirstTextBaseline`. |

```svelte
<zstack alignment="bottomTrailing">
  <roundedrectangle fill="blue.gradient" width={160} height={100} />
  <p color="white" weight="semibold" padding={8}>New</p>
</zstack>
```

### `spacer`

A `Spacer`: takes up the free space along the axis of its stack.

| Attribute   | Type     | Description                                                                     |
| ----------- | -------- | ------------------------------------------------------------------------------- |
| `minlength` | `number` | The minimum length of the spacer in points. It never shrinks below this length. |

```svelte
<hstack padding>
  <p>Total</p>
  <spacer minlength={20} />
  <p weight="semibold">$42.00</p>
</hstack>
```

### `grid`

A `Grid`: lays out its `gridrow` children as a table whose columns line up across rows.

| Attribute   | Type             | Description                                                                                              |
| ----------- | ---------------- | -------------------------------------------------------------------------------------------------------- |
| `alignment` | `LayerAlignment` | The alignment of each child within its grid cell, such as `center` or `topLeading`.                      |
| `spacing`   | `number`         | The horizontal and vertical space between cells, in points. `hspacing` and `vspacing` override each one. |
| `hspacing`  | `number`         | The horizontal space between columns, in points. Overrides `spacing`.                                    |
| `vspacing`  | `number`         | The vertical space between rows, in points. Overrides `spacing`.                                         |

```svelte
<grid alignment="leading" hspacing={24} vspacing={8} padding>
  <gridrow>
    <p weight="semibold">Plan</p>
    <p weight="semibold">Price</p>
  </gridrow>
  <hr />
  <gridrow>
    <p>Basic</p>
    <p>Free</p>
  </gridrow>
  <gridrow>
    <p>Pro</p>
    <p>$4.99</p>
  </gridrow>
</grid>
```

### `gridrow`

A `GridRow`: one row of a `grid`.

| Attribute   | Type                | Description                                      |
| ----------- | ------------------- | ------------------------------------------------ |
| `alignment` | `VerticalAlignment` | The vertical alignment of the cells in this row. |

```svelte
<grid spacing={8} padding>
  <gridrow alignment="bottom">
    <p font="largeTitle">A</p>
    <p font="caption">b</p>
    <p>c</p>
  </gridrow>
  <gridrow>
    <p colspan={2} maxwidth="infinity" background="yellow">Two columns</p>
    <p>One</p>
  </gridrow>
</grid>
```

### `group`

A `Group`: applies its modifiers to its children without adding a container.

This element has no attributes of its own.

```svelte
<vstack spacing={8}>
  <group font="headline" color="teal">
    <p>Both lines</p>
    <p>share one style</p>
  </group>
  <p>This one doesn't</p>
</vstack>
```

### `safeareabar`

A `.safeAreaBar`: pins its content to one edge of its parent, like `safeareainset`, and on iOS 26 and later it also gives the bar the scroll edge effect, so the content that scrolls under it fades out. Earlier iOS versions draw it as a `safeareainset`.

| Attribute   | Type                                       | Description                                                                                            |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `edge`      | `Edge`                                     | The edge of the parent to pin the content to: `top`, `bottom` (the default), `leading`, or `trailing`. |
| `alignment` | `HorizontalAlignment \| VerticalAlignment` | The alignment of the content along the edge.                                                           |
| `spacing`   | `number`                                   | The space in points between the content and the rest of the parent's content.                          |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
</script>

<div class="overflow-y-auto">
  <vstack
    alignment="leading"
    spacing={8}
    padding
    maxwidth="infinity"
    framealignment="leading"
  >
    {#each rows as row (row)}
      <p>Row {row}</p>
    {/each}
  </vstack>
  <safeareabar edge="bottom">
    <button variant="prominent" controlsize="large" onclick={() => {}}>
      Check out
    </button>
  </safeareabar>
</div>
```

### `safeareainset`

A `.safeAreaInset`: pins its content to one edge of its parent and insets the rest of the parent's content to make room.

| Attribute   | Type                                       | Description                                                                                            |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `edge`      | `Edge`                                     | The edge of the parent to pin the content to: `top`, `bottom` (the default), `leading`, or `trailing`. |
| `alignment` | `HorizontalAlignment \| VerticalAlignment` | The alignment of the content along the edge.                                                           |
| `spacing`   | `number`                                   | The space in points between the content and the rest of the parent's content.                          |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  const rows = Array.from({ length: 30 }, (_, index) => index + 1);
</script>

<div class="overflow-y-auto">
  <vstack
    alignment="leading"
    spacing={8}
    padding
    maxwidth="infinity"
    framealignment="leading"
  >
    {#each rows as row (row)}
      <p>Row {row}</p>
    {/each}
  </vstack>
  <safeareainset edge="bottom">
    <p maxwidth="infinity" padding background="thinMaterial">
      Pinned below the rows
    </p>
  </safeareainset>
</div>
```

### `flowstack`

A wrapping layout: it puts its children in rows and starts a new row when the next child doesn't fit the width, the way words wrap in a paragraph. `spacing` sets the gap between children in a row, `linespacing` sets the gap between rows, and `alignment` sets how each row is aligned.

| Attribute     | Type                                  | Description                                                         |
| ------------- | ------------------------------------- | ------------------------------------------------------------------- |
| `spacing`     | `number`                              | The space between children in a row, in points. Defaults to 8.      |
| `linespacing` | `number`                              | The space between rows, in points. Defaults to `spacing`.           |
| `alignment`   | `"leading" \| "center" \| "trailing"` | How each row sits in the width: `leading`, `center`, or `trailing`. |

```svelte
<script lang="ts">
  const tags = [
    "Svelte",
    "SwiftUI",
    "JavaScriptCore",
    "Layout",
    "Flow",
    "Wrapping rows",
    "Spacing",
    "Alignment",
  ];
</script>

<vstack spacing={16} alignment="leading">
  <flowstack spacing={8} linespacing={12}>
    {#each tags as tag (tag)}
      <p
        padding={{ horizontal: 10, vertical: 6 }}
        background="blue"
        color="white"
        radius={8}
      >
        {tag}
      </p>
    {/each}
  </flowstack>
  <flowstack spacing={8} alignment="center">
    {#each tags.slice(0, 5) as tag (tag)}
      <p
        padding={{ horizontal: 10, vertical: 6 }}
        background="teal"
        color="white"
        radius={8}
      >
        {tag}
      </p>
    {/each}
  </flowstack>
</vstack>
```

### `ios:arrangement`

An `ArrangementView` (iOS 27.1 and later): arranges a `primary` and a `secondary` child for the space it gets, such as side by side on the open iPhone Duo and stacked when it's closed. Before iOS 27.1, and on Mac Catalyst, macOS, and visionOS, it falls back to a stack. Don't put it inside an `sn-list`, a scrolling `div`, or a `form`, or around an `sn-stack`, `sn-split`, or `sn-tabs`; SwiftUI doesn't support those, and a debug build warns about them.

| Attribute | Type                   | Description                                                                                                                                                                                                                                   |
| --------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant` | `"split" \| "overlay"` | How it arranges its parts: `split` (the default) puts them side by side or one above the other, and `overlay` layers the primary part over the secondary part and can move them side by side when there's room, as on an unfolded iPhone Duo. |
| `axes`    | `ContainerAxes`        | The directions it may split in: `horizontal`, `vertical`, or `both` (the default).                                                                                                                                                            |

```svelte
<script lang="ts">
  type Placement = { zindex: number; axis: "horizontal" | "vertical" | null };

  const variants = ["split", "overlay"] as const;
  let index = $state(0);
  let primary = $state<Placement>();
  let secondary = $state<Placement>();

  function describe(placement: Placement | undefined) {
    if (placement == null) return "not reported";
    return `${placement.axis ?? "not split"}, layer ${placement.zindex}`;
  }
</script>

<vstack spacing={12} padding maxwidth="infinity" maxheight="infinity">
  <button
    variant="bordered"
    onclick={() => (index = (index + 1) % variants.length)}
    >Switch variant</button
  >
  <p font="headline" design="monospaced" testid="arrangement-variant">
    {variants[index]}
  </p>
  <ios:arrangement variant={variants[index]}>
    <primary
      ratio={0.6}
      overlayedge="leading"
      onarrangementchange={({ detail: placement }) => (primary = placement)}
    >
      <p
        font="title2"
        color="white"
        background="indigo"
        radius={12}
        maxwidth="infinity"
        maxheight="infinity"
        testid="arrangement-primary"
      >
        Now playing
      </p>
    </primary>
    <secondary
      overlayedge="trailing"
      onarrangementchange={({ detail: placement }) => (secondary = placement)}
    >
      <p
        font="title2"
        background="orange"
        radius={12}
        opacity={0.85}
        maxwidth="infinity"
        maxheight="infinity"
        testid="arrangement-secondary"
      >
        Lyrics
      </p>
    </secondary>
  </ios:arrangement>
  <p color="secondary" testid="primary-placement">
    Primary: {describe(primary)}
  </p>
  <p color="secondary" testid="secondary-placement">
    Secondary: {describe(secondary)}
  </p>
</vstack>
```

### `primary`

The main part of an `ios:arrangement`. In an `overlay` arrangement, it's in front.

| Attribute             | Type                                                                                                                           | Description                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ratio`               | `number`                                                                                                                       | The share of the split that this part prefers, from 0 to 1, such as `0.3`.                                                                                                                                                                                                                                 |
| `fixedsize`           | `boolean \| "horizontal" \| "vertical"`                                                                                        | Keeps this part at its ideal size in a split: `true` for both directions, or `horizontal` or `vertical`.                                                                                                                                                                                                   |
| `splitsize`           | `{ minWidth?: number; idealWidth?: number; maxWidth?: number; minHeight?: number; idealHeight?: number; maxHeight?: number; }` | The size limits of this part in a split, in points: `minWidth`, `idealWidth`, and `maxWidth` for a side-by-side split, and `minHeight`, `idealHeight`, and `maxHeight` for a split one above the other.                                                                                                    |
| `layoutpriority`      | `number`                                                                                                                       | Sets which part the split sizes first. The higher priority goes first. Defaults to 0.                                                                                                                                                                                                                      |
| `overlayedge`         | `"top" \| "bottom" \| "leading" \| "trailing"`                                                                                 | The edge this part moves to when an `overlay` arrangement puts its parts side by side: `top`, `bottom`, `leading`, or `trailing`.                                                                                                                                                                          |
| `onarrangementchange` | `(event: CustomEvent<{ zindex: number; axis: "horizontal" \| "vertical" \| null; }>) => void`                                  | Runs when the part's place in the arrangement changes, with `zindex`, its layer in an `overlay` arrangement (higher is in front), and `axis`, the direction of the split, which is `horizontal`, `vertical`, or `null` when the parts aren't split. Use it to show less in a part that's behind or narrow. |

This element doesn't take modifiers.

```svelte
<ios:arrangement variant="split" maxheight={320} padding>
  <primary
    splitsize={{
      minWidth: 160,
      idealWidth: 220,
      minHeight: 120,
      idealHeight: 180,
    }}
    layoutpriority={1}
  >
    <p
      color="white"
      background="teal"
      radius={12}
      maxwidth="infinity"
      maxheight="infinity"
    >
      Chart
    </p>
  </primary>
  <secondary>
    <p
      background="secondary"
      radius={12}
      maxwidth="infinity"
      maxheight="infinity"
    >
      News
    </p>
  </secondary>
</ios:arrangement>
```

### `secondary`

The second part of an `ios:arrangement`. In an `overlay` arrangement, it's behind the primary part.

| Attribute             | Type                                                                                                                           | Description                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ratio`               | `number`                                                                                                                       | The share of the split that this part prefers, from 0 to 1, such as `0.3`.                                                                                                                                                                                                                                 |
| `fixedsize`           | `boolean \| "horizontal" \| "vertical"`                                                                                        | Keeps this part at its ideal size in a split: `true` for both directions, or `horizontal` or `vertical`.                                                                                                                                                                                                   |
| `splitsize`           | `{ minWidth?: number; idealWidth?: number; maxWidth?: number; minHeight?: number; idealHeight?: number; maxHeight?: number; }` | The size limits of this part in a split, in points: `minWidth`, `idealWidth`, and `maxWidth` for a side-by-side split, and `minHeight`, `idealHeight`, and `maxHeight` for a split one above the other.                                                                                                    |
| `layoutpriority`      | `number`                                                                                                                       | Sets which part the split sizes first. The higher priority goes first. Defaults to 0.                                                                                                                                                                                                                      |
| `overlayedge`         | `"top" \| "bottom" \| "leading" \| "trailing"`                                                                                 | The edge this part moves to when an `overlay` arrangement puts its parts side by side: `top`, `bottom`, `leading`, or `trailing`.                                                                                                                                                                          |
| `onarrangementchange` | `(event: CustomEvent<{ zindex: number; axis: "horizontal" \| "vertical" \| null; }>) => void`                                  | Runs when the part's place in the arrangement changes, with `zindex`, its layer in an `overlay` arrangement (higher is in front), and `axis`, the direction of the split, which is `horizontal`, `vertical`, or `null` when the parts aren't split. Use it to show less in a part that's behind or narrow. |

This element doesn't take modifiers.

```svelte
<ios:arrangement variant="overlay" maxheight={320} padding>
  <primary overlayedge="bottom">
    <hstack spacing={24} padding background="regularMaterial" radius={16}>
      <sn-icon name="sf:backward.fill" />
      <sn-icon name="sf:pause.fill" font="title" />
      <sn-icon name="sf:forward.fill" />
    </hstack>
  </primary>
  <secondary overlayedge="top" fixedsize="vertical">
    <p
      font="largeTitle"
      color="white"
      background="indigo"
      radius={16}
      maxwidth="infinity"
      maxheight="infinity"
    >
      Video
    </p>
  </secondary>
</ios:arrangement>
```

## Scrolling and lazy containers

### `lazyvgrid`

A `LazyVGrid`: a grid of columns that creates its children as they scroll into view.

| Attribute   | Type                        | Description                                                                                                                                                                                                                                                    |
| ----------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns`   | `number \| Array<GridItem>` | The columns: a number of equal flexible columns, or an array of column items. An item is a number for a fixed width, `{ min, max }` for a flexible column, `{ fixed }` for a fixed width, or `{ adaptive }` for as many columns of at least that width as fit. |
| `spacing`   | `number`                    | The space between columns and rows, in points.                                                                                                                                                                                                                 |
| `alignment` | `HorizontalAlignment`       | The horizontal alignment of the content in each column.                                                                                                                                                                                                        |
| `pinned`    | `Pinned`                    | Keeps the headers, the footers, or both on screen while their items scroll: `headers`, `footers`, or `both`.                                                                                                                                                   |

```svelte
<script lang="ts">
  const symbols: Array<`sf:${string}`> = [
    "sf:sun.max",
    "sf:moon",
    "sf:cloud",
    "sf:cloud.rain",
    "sf:snowflake",
    "sf:wind",
    "sf:bolt",
    "sf:rainbow",
    "sf:tornado",
    "sf:thermometer.sun",
    "sf:umbrella",
    "sf:drop",
  ];
</script>

<div class="overflow-y-auto">
  <lazyvgrid columns={[{ adaptive: 80 }]} spacing={12} padding>
    {#each symbols as name (name)}
      <sn-icon
        {name}
        font="title"
        width={80}
        height={80}
        background="secondarySystemBackground"
        radius={12}
      />
    {/each}
  </lazyvgrid>
</div>
```

### `lazyhgrid`

A `LazyHGrid`: a grid of rows that creates its children as they scroll into view.

| Attribute   | Type                        | Description                                                                                                                                                                                                                                        |
| ----------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rows`      | `number \| Array<GridItem>` | The rows: a number of equal flexible rows, or an array of row items. An item is a number for a fixed height, `{ min, max }` for a flexible row, `{ fixed }` for a fixed height, or `{ adaptive }` for as many rows of at least that height as fit. |
| `spacing`   | `number`                    | The space between rows and columns, in points.                                                                                                                                                                                                     |
| `alignment` | `VerticalAlignment`         | The vertical alignment of the content in each row.                                                                                                                                                                                                 |
| `pinned`    | `Pinned`                    | Keeps the headers, the footers, or both on screen while their items scroll: `headers`, `footers`, or `both`.                                                                                                                                       |

```svelte
<script lang="ts">
  const numbers = Array.from({ length: 60 }, (_, index) => index + 1);
</script>

<div class="overflow-x-auto">
  <lazyhgrid rows={3} spacing={12} padding height={240}>
    {#each numbers as number (number)}
      <p width={60} height={60} background="mint" radius={8}>{number}</p>
    {/each}
  </lazyhgrid>
</div>
```

## Lists and forms

### `sn-list`

A `List`: a scrolling list of rows that can be selected, edited, and refreshed.

| Attribute                 | Type                                                                                                                  | Description                                                                                                                                                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `indicators`              | `boolean \| "automatic" \| "visible" \| "hidden" \| "never"`                                                          | Whether the scroll indicators show: `automatic`, `visible`, `hidden`, or `never`, or a boolean where `false` hides them. `hidden` hides them where the system allows it, and `never` hides them even where the system would otherwise show them.               |
| `bounce`                  | `"automatic" \| "always" \| "basedOnSize"`                                                                            | When the content bounces past its edges: `automatic`, `always`, or `basedOnSize`, which bounces only when the content is larger than the view.                                                                                                                 |
| `anchor`                  | `UnitPointName`                                                                                                       | The point the scroll starts at, as a unit point such as `bottom`, which suits a chat.                                                                                                                                                                          |
| `onscroll`                | `(event: CustomEvent<ScrollGeometry>) => void`                                                                        | Runs as the content scrolls, with the scroll position and sizes in points, at most 30 times a second and always for the final position. To change how an element looks as it scrolls, use `scrolltransition` or `parallax`, which run in Swift on every frame. |
| `onrefresh`               | `(event: CustomEvent<AbortSignal>) => Promise<unknown> \| void`                                                       | Runs when the user pulls to refresh. If it returns a promise, the spinner stays until the promise settles. The signal aborts when the view goes away before the refresh finishes, so pass it to `fetch` to cancel the request.                                 |
| `scrolldisabled`          | `boolean`                                                                                                             | Stops the content from scrolling, and keeps it in place.                                                                                                                                                                                                       |
| `scrollid`                | `string \| number \| null`                                                                                            | The `tag` of the row at the top of the scrolled content, or `null` when no tagged row is there. Set it to scroll that row to the top. Rows are the tagged children of a scrolling `div` or the rows of an `sn-list`.                                           |
| `bind:scrollid`           | `string \| number \| null`                                                                                            | Keeps your state in sync with `scrollid`, in both directions.                                                                                                                                                                                                  |
| `onscrollidchange`        | `(event: CustomEvent<string \| number \| null>) => void`                                                              | Runs with the `tag` of the row at the top when the user scrolls a different row there, or with `null` when no tagged row is there.                                                                                                                             |
| `onscrollphase`           | `(event: CustomEvent<ScrollPhaseValue>) => void`                                                                      | Runs when the scroll phase changes, with `phase`: `idle`, `tracking` (a finger is on the content), `interacting`, `decelerating`, or `animating`.                                                                                                              |
| `ondelete`                | `(event: CustomEvent<Array<number>>) => void`                                                                         | Runs when the user deletes rows, with the positions of the deleted rows among the element's children.                                                                                                                                                          |
| `onmove`                  | `(event: CustomEvent<RowMove>) => void`                                                                               | Runs when the user moves a row, with the rows that moved and the position they moved to.                                                                                                                                                                       |
| `multiple`                | `false \| true`                                                                                                       | Set to `false`, or leave it out, to allow only one selected row. Set to `true` to let the user select several rows.                                                                                                                                            |
| `selection`               | `string \| number \| null \| Array<string \| number>`                                                                 | The `tag` of the selected row, or `null` when nothing is selected. The `tag`s of the selected rows.                                                                                                                                                            |
| `onselectionchange`       | `((event: CustomEvent<string \| number \| null>) => void) \| ((event: CustomEvent<Array<string \| number>>) => void)` | Runs when the selection changes, with the selected row's `tag`, or `null`. Runs when the selection changes, with the array of selected `tag`s.                                                                                                                 |
| `bind:selection`          | `string \| number \| null \| Array<string \| number>`                                                                 | Keeps your state in sync with `selection`, in both directions.                                                                                                                                                                                                 |
| `variant`                 | `"automatic" \| "plain" \| "inset" \| "grouped" \| "insetGrouped" \| "sidebar"`                                       | The list style: `automatic`, `plain`, `inset`, `grouped`, `insetGrouped`, or `sidebar`.                                                                                                                                                                        |
| `editing`                 | `boolean`                                                                                                             | Turns edit mode on or off.                                                                                                                                                                                                                                     |
| `oneditingchange`         | `(event: CustomEvent<boolean>) => void`                                                                               | Runs when SwiftUI turns edit mode on or off, with the new `editing` value.                                                                                                                                                                                     |
| `bind:editing`            | `boolean`                                                                                                             | Keeps your state in sync with `editing`, in both directions.                                                                                                                                                                                                   |
| `sectionindex`            | `BarVisibility`                                                                                                       | Shows or hides the section index along the trailing edge, for sections that have an `indexlabel`.                                                                                                                                                              |
| `scrollcontentbackground` | `BarVisibility`                                                                                                       | `hidden` or `false` removes the system background behind the rows, so a `containerbackground` or the element's own background shows through, like SwiftUI's `scrollContentBackground(.hidden)`. Also takes `automatic` and `visible`.                          |
| `rowspacing`              | `number`                                                                                                              | The space between rows in points, like SwiftUI's `listRowSpacing`. iOS and visionOS only.                                                                                                                                                                      |

```svelte
<script lang="ts">
  import { move } from "@sveltenative/swiftui";

  let tasks = $state([
    "Write",
    "Edit",
    "Publish",
    ...Array.from({ length: 27 }, (_, index) => `Task ${index + 4}`),
  ]);
  let editing = $state(false);
  let topTask: string | number | null = $state(null);
</script>

<sn-list
  variant="insetGrouped"
  contentmargins={{ top: 24 }}
  testid="tasks"
  {editing}
  bind:scrollid={topTask}
  oneditingchange={({ detail: next }) => (editing = next)}
  ondelete={({ detail: indices }) =>
    (tasks = tasks.filter((_, index) => !indices.includes(index)))}
  onmove={({ detail: { from, to } }) => move(tasks, from, to)}
  onrefresh={() => new Promise((resolve) => setTimeout(resolve, 1000))}
>
  {#each tasks as task (task)}
    <p tag={task}>{task}</p>
  {/each}
  <safeareainset edge="bottom">
    <hstack spacing={12} padding background="thinMaterial">
      <button variant="bordered" onclick={() => (topTask = "Task 25")}
        >Show task 25</button
      >
      <p testid="list-top" font="caption" color="secondary">
        Top: {topTask ?? "none"}
      </p>
    </hstack>
  </safeareainset>
</sn-list>
<sn-toolbar>
  <sn-edit-button />
</sn-toolbar>
```

### `sn-table`

A `Table`: rows of data in columns with headers, which the user can select and sort. Its `sn-table-column` children define the columns, and each `sn-table-row` child is a row. On iPhone and in other compact widths, a table shows only its first column.

| Attribute           | Type                                                                                                                  | Description                                                                                                                                                                                                                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `multiple`          | `false \| true`                                                                                                       | Set to `false`, or leave it out, to allow only one selected row. Set to `true` to let the user select several rows.                                                                                                                                                                                          |
| `selection`         | `string \| number \| null \| Array<string \| number>`                                                                 | The `tag` of the selected row, or `null` when nothing is selected. The `tag`s of the selected rows.                                                                                                                                                                                                          |
| `onselectionchange` | `((event: CustomEvent<string \| number \| null>) => void) \| ((event: CustomEvent<Array<string \| number>>) => void)` | Runs when the selection changes, with the selected row's `tag`, or `null`. Runs when the selection changes, with the array of selected `tag`s.                                                                                                                                                               |
| `bind:selection`    | `string \| number \| null \| Array<string \| number>`                                                                 | Keeps your state in sync with `selection`, in both directions.                                                                                                                                                                                                                                               |
| `sort`              | `TableSort \| null`                                                                                                   | The column the rows are sorted by, as `{ column, order }`: the column's `id` (or its position when it has none) and `forward` or `reverse`. Setting `sort`, `onsortchange`, or `bind:sort` makes the column headers sortable. The table doesn't reorder the rows itself, so sort your array when it changes. |
| `onsortchange`      | `(event: CustomEvent<TableSort>) => void`                                                                             | Runs when the user taps a column header to sort by it, with the new `{ column, order }`.                                                                                                                                                                                                                     |
| `bind:sort`         | `TableSort \| null`                                                                                                   | Keeps your state in sync with `sort`, in both directions.                                                                                                                                                                                                                                                    |

```svelte
<script lang="ts">
  import type { TableSort } from "@sveltenative/swiftui";

  const files = $state([
    { name: "Budget.numbers", kind: "Spreadsheet", size: 48 },
    { name: "Notes.txt", kind: "Text", size: 2 },
    { name: "Trip.key", kind: "Presentation", size: 1200 },
  ]);
  let selected = $state<string | number | null>(null);
  let sort = $state<TableSort | null>({ column: "name", order: "forward" });

  function sortBy(next: TableSort): void {
    sort = next;
    const direction = next.order === "forward" ? 1 : -1;
    files.sort((a, b) =>
      next.column === "size"
        ? (a.size - b.size) * direction
        : a.name.localeCompare(b.name) * direction,
    );
  }
</script>

<vstack spacing={0}>
  <sn-table
    bind:selection={selected}
    {sort}
    onsortchange={({ detail }) => sortBy(detail)}
    maxheight="infinity"
  >
    <sn-table-column id="name" title="Name" width={{ min: 160 }} />
    <sn-table-column id="kind" title="Kind" />
    <sn-table-column id="size" title="Size" width={80} />
    {#each files as file (file.name)}
      <sn-table-row tag={file.name}>
        <sn-label title={file.name} icon="sf:doc"></sn-label>
        <p color="secondary">{file.kind}</p>
        <p monospaceddigit>{file.size} KB</p>
      </sn-table-row>
    {/each}
  </sn-table>
  <p testid="table-status" font="footnote" color="secondary" padding>
    Selected: {selected ?? "nothing"}, first: {files[0]?.name}
  </p>
</vstack>
```

### `sn-table-column`

A `TableColumn` in an `sn-table`: a column with a header. Each row's child elements fill the columns in order.

| Attribute | Type                                                        | Description                                                                                                     |
| --------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `id`      | `string`                                                    | Identifies the column in the table's `sort`. Without it, the column's position, counting from 0, identifies it. |
| `title`   | `string`                                                    | The header of the column.                                                                                       |
| `width`   | `number \| { min?: number; ideal?: number; max?: number; }` | The width of the column in points, or `{ min, ideal, max }` for a range.                                        |

This element doesn't take modifiers.

```svelte
<sn-table>
  <sn-table-column title="City" width={{ min: 120, ideal: 200 }} />
  <sn-table-column title="Country" />
  <sn-table-column title="Population" width={110} />
  {#each [["Tokyo", "Japan", "37.1M"], ["Delhi", "India", "33.8M"], ["Shanghai", "China", "29.9M"]] as [city, country, population] (city)}
    <sn-table-row>
      <p>{city}</p>
      <p color="secondary">{country}</p>
      <p monospaceddigit>{population}</p>
    </sn-table-row>
  {/each}
</sn-table>
```

### `sn-table-row`

A `TableRow` in an `sn-table`. Its child elements are its cells, one for each `sn-table-column` in order.

| Attribute | Type               | Description                                                        |
| --------- | ------------------ | ------------------------------------------------------------------ |
| `tag`     | `string \| number` | The value the table's `selection` holds when this row is selected. |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let picked = $state<Array<string | number>>([]);
</script>

<sn-table multiple bind:selection={picked}>
  <sn-table-column title="Task" />
  <sn-table-column title="Owner" />
  {#each [["Draft the brief", "Ada"], ["Review the budget", "Grace"], ["Book the venue", "Alan"]] as [task, owner] (task)}
    <sn-table-row tag={task}>
      <sn-label title={task} icon="sf:checklist"></sn-label>
      <p color="secondary">{owner}</p>
    </sn-table-row>
  {/each}
</sn-table>
```

### `sn-edit-button`

An `EditButton`: switches the lists on its screen in and out of edit mode, labeled Edit or Done in the user's language. Put it in an `sn-toolbar`. A list's `editing`, `oneditingchange`, and `bind:editing` follow it. iOS only.

This element has no attributes of its own.

```svelte
<script lang="ts">
  let books = $state(["The Iliad", "The Odyssey", "The Aeneid"]);
  let editing = $state(false);
</script>

<vstack spacing={0}>
  <p testid="edit-status" padding font="footnote" color="secondary">
    {editing ? "Editing" : "Not editing"}
  </p>
  <sn-list
    bind:editing
    ondelete={({ detail: indices }) =>
      (books = books.filter((_, index) => !indices.includes(index)))}
  >
    {#each books as book (book)}
      <p>{book}</p>
    {/each}
  </sn-list>
</vstack>
<sn-toolbar>
  <sn-edit-button />
</sn-toolbar>
```

### `sn-section`

A `Section`: groups rows under an optional `header` and `footer`, in a `form` or an `sn-list`.

| Attribute          | Type                                          | Description                                                                                                                                                                                                                                                           |
| ------------------ | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ondelete`         | `(event: CustomEvent<Array<number>>) => void` | Runs when the user deletes rows, with the positions of the deleted rows among the element's children.                                                                                                                                                                 |
| `onmove`           | `(event: CustomEvent<RowMove>) => void`       | Runs when the user moves a row, with the rows that moved and the position they moved to.                                                                                                                                                                              |
| `header`           | `string`                                      | The header shown above the rows. A `header` child can replace it with custom content.                                                                                                                                                                                 |
| `footer`           | `string`                                      | The footer shown below the rows. A `footer` child can replace it with custom content. Collapsible sections leave it out.                                                                                                                                              |
| `indexlabel`       | `string`                                      | A letter for this section in the list's section index, on iOS 26 and later.                                                                                                                                                                                           |
| `expanded`         | `boolean`                                     | Whether the section shows its rows. Setting `expanded`, `onexpandedchange`, or `bind:expanded` makes the section collapsible, like SwiftUI's `Section(isExpanded:)`. In a `sidebar` list, the user collapses it from its header. A collapsible section has no footer. |
| `onexpandedchange` | `(event: CustomEvent<boolean>) => void`       | Runs when the user expands or collapses the section, with the new `expanded` value.                                                                                                                                                                                   |
| `bind:expanded`    | `boolean`                                     | Keeps your state in sync with `expanded`, in both directions.                                                                                                                                                                                                         |

```svelte
<script lang="ts">
  let note = $state("");
</script>

<sn-list rowspacing={8}>
  <sn-section header="Fruits" footer="In season this week.">
    <p>Apples</p>
    <p>Pears</p>
  </sn-section>
  <sn-section>
    <header>
      <sn-label title="Vegetables" icon="sf:carrot"></sn-label>
    </header>
    <p>Carrots</p>
  </sn-section>
  <sn-section>
    <input placeholder="Note" bind:value={note} />
    {#if note !== ""}
      <footer>
        <p>{note.length} characters</p>
      </footer>
    {/if}
  </sn-section>
</sn-list>
```

### `sn-swipe-actions`

A `.swipeActions` modifier that adds its `button` children as the swipe actions of the enclosing list row. A row can have one for each edge.

| Attribute   | Type                      | Description                                                                                                   |
| ----------- | ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `edge`      | `"leading" \| "trailing"` | The edge of the row that the swipe starts from: `leading` or `trailing`.                                      |
| `fullswipe` | `boolean`                 | Set to `false` so a long swipe only reveals the actions instead of running the first one. Defaults to `true`. |

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let messages = $state(["Lunch?", "Invoice", "Photos"]);
  let flagged: Array<string> = $state([]);

  function toggleFlag(message: string) {
    flagged = flagged.includes(message)
      ? flagged.filter((other) => other !== message)
      : [...flagged, message];
  }
</script>

<sn-list>
  {#each messages as message (message)}
    <hstack>
      <p>{message}</p>
      {#if flagged.includes(message)}
        <spacer />
        <sn-icon name="sf:flag.fill" color="orange" label="Flagged" />
      {/if}
      <sn-swipe-actions fullswipe={false}>
        <button
          role="destructive"
          onclick={() =>
            (messages = messages.filter((other) => other !== message))}
        >
          <sn-label title="Delete" icon="sf:trash" />
        </button>
      </sn-swipe-actions>
      <sn-swipe-actions edge="leading">
        <button tint="orange" onclick={() => toggleFlag(message)}>
          <sn-label title="Flag" icon="sf:flag" />
        </button>
      </sn-swipe-actions>
    </hstack>
  {/each}
</sn-list>
```

### `sn-section-actions`

Buttons for an `sn-section` or `sn-tab-group`, like SwiftUI's `sectionActions`. Its `button` children appear after the section's rows on iOS, and when the pointer is over the section on macOS.

This element has no attributes of its own.

This element doesn't take modifiers.

```svelte
<script lang="ts">
  let vegetables = $state(["Carrots"]);
</script>

<sn-list>
  <sn-section header="Vegetables">
    {#each vegetables as vegetable (vegetable)}
      <p>{vegetable}</p>
    {/each}
    <sn-section-actions>
      <button
        onclick={() =>
          (vegetables = [...vegetables, `Vegetable ${vegetables.length + 1}`])}
      >
        <sn-label title="Add a vegetable" icon="sf:plus"></sn-label>
      </button>
    </sn-section-actions>
  </sn-section>
</sn-list>
```

### `form`

A `Form`: a screen with the grouped look of the Settings app that a `button` with `type="submit"` submits once its constraints pass.

| Attribute    | Type                                     | Description                                                                                                                                                                                             |
| ------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `novalidate` | `boolean`                                | Skips the constraint checks when the form submits.                                                                                                                                                      |
| `onsubmit`   | `EventHandler<SubmitEvent, FormElement>` | Runs when the form submits, once its controls pass their constraints, and you can use `currentTarget.elements` to list the controls inside it and `elements.namedItem(name)` to find one by its `name`. |
| `onreset`    | `EventHandler<Event, FormElement>`       | Because the form doesn't restore values on its own, reset your state in the handler that runs when a `button` with `type="reset"` resets the form.                                                      |
| `oninput`    | `EventHandler<Event, FormElement>`       | Runs when a control inside the form runs `oninput`, after the control's own handler.                                                                                                                    |
| `onchange`   | `EventHandler<Event, FormElement>`       | Runs when a control inside the form runs `onchange`, after the control's own handler.                                                                                                                   |

```svelte
<script lang="ts">
  let name = $state("");
  let submitted = $state("");
  let resets = $state(0);
  let notify = $state(false);
</script>

<form
  onsubmit={(event) => {
    submitted = JSON.stringify(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
  }}
  onreset={() => {
    name = "";
    notify = false;
    resets += 1;
  }}
>
  <input
    name="name"
    placeholder="Name"
    required
    value={name}
    oninput={(event) => (name = event.currentTarget.value)}
  />
  <label
    ><input
      name="notify"
      type="checkbox"
      checked={notify}
      onchange={(event) => (notify = event.currentTarget.checked)}
    />Notify me</label
  >
  <button type="submit">Submit</button>
  <button type="reset">Reset</button>
  <p>Submitted: {submitted}</p>
  <p>Resets: {resets}</p>
</form>
```

### `fieldset`

A group of controls under a `legend`, which draws a `Section` inside a `form`, and a `GroupBox` elsewhere.

| Attribute  | Type      | Description                                                                                                     |
| ---------- | --------- | --------------------------------------------------------------------------------------------------------------- |
| `disabled` | `boolean` | Disables every control inside the element. Turns off every control in the group, so the user can't change them. |
| `name`     | `string`  | The name of the group.                                                                                          |

```svelte
<script lang="ts">
  let locked = $state(false);
  let city = $state("");
</script>

<form>
  <fieldset disabled={locked}>
    <legend>Address</legend>
    <input
      placeholder="City"
      value={city}
      oninput={(event) => (city = event.currentTarget.value)}
    />
  </fieldset>
  <label
    ><input
      type="checkbox"
      checked={locked}
      onchange={(event) => (locked = event.currentTarget.checked)}
    />Lock the address</label
  >
</form>
```

### `details`

A `DisclosureGroup` that shows its content when the user expands it, with its `summary` child as the title.

| Attribute   | Type                                        | Description                                                                                      |
| ----------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `open`      | `boolean`                                   | Whether the details are expanded.                                                                |
| `bind:open` | `boolean`                                   | Keeps your state in sync with `open`, in both directions.                                        |
| `ontoggle`  | `EventHandler<ToggleEvent, DetailsElement>` | Runs when the user expands or collapses the details, with the new value in `currentTarget.open`. |

```svelte
<script lang="ts">
  type Item = { name: string; children?: Array<Item> };

  const files: Array<Item> = [
    {
      name: "Documents",
      children: [
        {
          name: "Taxes",
          children: [{ name: "2025.pdf" }, { name: "2026.pdf" }],
        },
        { name: "Resume.pages" },
      ],
    },
    { name: "Photos", children: [{ name: "Beach.heic" }] },
  ];
  let selected = $state<string | number | null>(null);
  let recents = $state(true);
  let open = $state(false);
  let logging = $state(false);
</script>

{#snippet outline(items: Array<Item>)}
  {#each items as item (item.name)}
    {#if item.children == null}
      <sn-label tag={item.name} title={item.name} icon="sf:doc" />
    {:else}
      <details>
        <summary><sn-label title={item.name} icon="sf:folder" /></summary>
        {@render outline(item.children)}
      </details>
    {/if}
  {/each}
{/snippet}

<sn-list variant="sidebar" bind:selection={selected}>
  <sn-section header="Recents" bind:expanded={recents}>
    <sn-label
      testid="recent-file"
      tag="Notes.txt"
      title="Notes.txt"
      icon="sf:doc"
    />
  </sn-section>
  <sn-section header="Files">
    {@render outline(files)}
  </sn-section>
  <sn-section header="Settings">
    <details {open} ontoggle={(event) => (open = event.currentTarget.open)}>
      <summary>Advanced</summary>
      <label>
        Debug logging
        <input type="checkbox" bind:checked={logging} />
      </label>
    </details>
    <p testid="details-open" font="footnote" color="secondary">
      Advanced: {open ? "open" : "closed"}
    </p>
    <p testid="outline-status" font="footnote" color="secondary">
      Selected: {selected ?? "nothing"}, recents {recents ? "shown" : "hidden"}
    </p>
  </sn-section>
</sn-list>
```

### `label`

A label is the text of a control, or a row that holds one, and tapping the text activates the control with the `for` id, or the first control inside the label. Inside `sn-menu` and `sn-control-group`, a label draws a custom row, with its text on the leading side and its control on the trailing side.

| Attribute | Type     | Description                                    |
| --------- | -------- | ---------------------------------------------- |
| `for`     | `string` | The `id` of the control that the label is for. |

```svelte
<script lang="ts">
  let width = $state(40);
  let wifi = $state(true);
</script>

<form>
  <label>Width <output>{width}</output></label>
  <input
    id="width"
    type="range"
    min={0}
    max={100}
    value={width}
    oninput={(event) => (width = event.currentTarget.valueAsNumber)}
  />
  <label for="wifi"
    ><input
      id="wifi"
      type="checkbox"
      checked={wifi}
      onchange={(event) => (wifi = event.currentTarget.checked)}
    />Wi-Fi</label
  >
  <label>Nickname <input placeholder="Your nickname" /></label>
  <label>Version <output>1.2</output></label>
</form>
```

### `sn-control-group`

A `ControlGroup`: joins its controls, such as buttons, into one control.

| Attribute | Type     | Description                                                                                                |
| --------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| `title`   | `string` | The title of the group, which a `label` child that holds no control replaces when you want a custom title. |

```svelte
<script lang="ts">
  let zoom = $state(100);
</script>

<vstack spacing={12}>
  <sn-control-group title="Zoom">
    <button onclick={() => (zoom -= 10)}>
      <sn-icon name="sf:minus.magnifyingglass" label="Zoom out" />
    </button>
    <button onclick={() => (zoom += 10)}>
      <sn-icon name="sf:plus.magnifyingglass" label="Zoom in" />
    </button>
  </sn-control-group>
  <p color="secondary">{zoom}%</p>
</vstack>
```

## Text and images

### `time`

A `Text` that shows a date, formatted for the user's locale and time zone. Inside an `sn-timeline`, it shows the time of each tick unless `datetime` is set.

| Attribute         | Type                                                              | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `style`           | `string`                                                          | CSS declarations, such as `padding: 8px; background-color: #eee`, that set this element's attributes. A fixed string compiles at build time, and a value that changes, such as `style="width: {w}px"` or a `style:` directive, maps at run time. Explicit attributes on the element take precedence, and declarations without a native equivalent produce a warning. See [Styling](styling.md). Shows the date in one of SwiftUI's styles: `time`, `date`, `relative` (such as 2 minutes ago), `offset` (such as +2 minutes), or `timer` (a running count, such as 2:05), of which only the `relative`, `offset`, and `timer` styles keep updating. |
| `datetime`        | `Date \| string`                                                  | The moment to show, as a `Date` or an ISO 8601 string. Without it, the element shows the timeline's tick, or the time it was drawn outside an `sn-timeline`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `date`            | `"numeric" \| "abbreviated" \| "long" \| "complete" \| "omitted"` | How the date part is written: `numeric`, `abbreviated`, `long`, `complete`, or `omitted`, defaulting to `numeric`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `time`            | `"shortened" \| "standard" \| "complete" \| "omitted"`            | How the time part is written: `shortened`, `standard`, `complete`, or `omitted`, defaulting to `shortened`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `monospaceddigit` | `boolean`                                                         | Uses digits of equal width, so the text doesn't shift as the time changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

```svelte
<form>
  <label
    >Start <time
      datetime="2026-12-01T09:30:00Z"
      style="date"
      date="long"
    /></label
  >
  <label
    >Updated <time datetime="2026-12-01T09:30:00Z" style="relative" /></label
  >
  <label
    >Clock <time
      datetime="2026-12-01T09:30:00Z"
      style="time"
      time="standard"
    /></label
  >
</form>
```

### `sn-timeline`

A `TimelineView`: redraws its children on a schedule that runs in Swift, so a clock can tick without JavaScript updating it each time. `time` children without a `value` show the time of each tick.

| Attribute  | Type                                                                     | Description                                                                                                                                                                                                                 |
| ---------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schedule` | `"everysecond" \| "everyminute" \| "animation" \| { periodic: number; }` | How often the children redraw: `everysecond`, `everyminute`, `animation` (every frame), or `{ periodic: seconds }`. Ticks land on whole intervals, so `everyminute` ticks as each minute starts. Defaults to `everysecond`. |
| `paused`   | `boolean`                                                                | Stops the ticks. The children keep showing the time of the last tick.                                                                                                                                                       |

```svelte
<script lang="ts">
  let paused = $state(false);
</script>

<vstack spacing={20} padding>
  <sn-timeline {paused}>
    <time
      date="omitted"
      time="standard"
      font="largeTitle"
      weight="semibold"
      monospaceddigit
      testid="clock"
    />
  </sn-timeline>
  <sn-timeline schedule="everyminute">
    <time date="long" color="secondary" />
  </sn-timeline>
  <label
    ><input
      type="checkbox"
      checked={paused}
      onchange={(event) => (paused = event.currentTarget.checked)}
    />Pause the clock</label
  >
</vstack>
```

### `sn-icon`

An icon from an icon set: an SF Symbol on Apple platforms, or a vector icon drawn as a native path.

| Attribute     | Type                                                                                                                | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `size`        | `number`                                                                                                            | A font size in points. Without `fontname`, it's a fixed size, like `.system(size:)`, and it doesn't follow Dynamic Type. When an element has both, it replaces `font`, and development builds warn. With `fontname` and `font`, it's the base size that scales with Dynamic Type relative to that text style. The side length in points. An SF Symbol uses it as its font size, and a vector icon uses it as its frame.                                          |
| `name`        | `IconName`                                                                                                          | The icon, as `set:name` such as `lucide:heart`, `sf:heart.fill`, or `app:logo`, or an alias such as `favorite`. A name without a set uses the platform's default set. Without `name`, the `sn-icon` draws its children instead, which is how an `sn-label` gets an icon you draw yourself.                                                                                                                                                                       |
| `ios`         | `IconName`                                                                                                          | The icon on iOS, when it differs from `name`, such as `sf:heart.fill`.                                                                                                                                                                                                                                                                                                                                                                                           |
| `android`     | `IconName`                                                                                                          | The icon on Android, when it differs from `name`, such as `material-symbols:favorite`.                                                                                                                                                                                                                                                                                                                                                                           |
| `web`         | `IconName`                                                                                                          | The icon on the web, when it differs from `name`, such as `lucide:heart`.                                                                                                                                                                                                                                                                                                                                                                                        |
| `strokewidth` | `number`                                                                                                            | The stroke width of a vector icon, in the icon's own units, where most sets use 24. A smaller value draws a lighter line. SF Symbols ignore it.                                                                                                                                                                                                                                                                                                                  |
| `label`       | `string`                                                                                                            | The accessibility label that VoiceOver reads, such as `Delete to-do`. Without it, VoiceOver reads the symbol's built-in description.                                                                                                                                                                                                                                                                                                                             |
| `value`       | `number`                                                                                                            | A value from 0 to 1 that fills a variable symbol, such as `wifi`, part of the way.                                                                                                                                                                                                                                                                                                                                                                               |
| `variant`     | `SymbolVariant \| `${SymbolVariant} ${SymbolVariant}``                                                              | Symbol variants: `fill`, `slash`, `circle`, `square`, or `rectangle`. Combine them with a space, such as `circle fill`.                                                                                                                                                                                                                                                                                                                                          |
| `rendering`   | `"monochrome" \| "hierarchical" \| "palette" \| "multicolor"`                                                       | The rendering mode: `monochrome`, `hierarchical`, `palette`, or `multicolor`.                                                                                                                                                                                                                                                                                                                                                                                    |
| `colors`      | `Array<Color>`                                                                                                      | Up to three colors for the `palette` rendering mode.                                                                                                                                                                                                                                                                                                                                                                                                             |
| `effect`      | `"bounce" \| "pulse" \| "variableColor" \| "breathe" \| "rotate" \| "wiggle" \| "scale" \| "appear" \| "disappear"` | An animation for the symbol: `bounce`, `pulse`, `variableColor`, `breathe`, `rotate`, `wiggle`, `scale`, `appear`, or `disappear`. Without `trigger`, it repeats while `active` is `true`. `appear` draws the symbol in when it first shows up and whenever `active` turns `true`, and keeps it hidden while `active` is `false`. `disappear` hides the symbol while `active` is `true` and draws it back in when `active` turns `false`. Both ignore `trigger`. |
| `trigger`     | `string \| number \| boolean`                                                                                       | When this value changes, `effect` plays once instead of repeating. `scale` scales the symbol up and back down.                                                                                                                                                                                                                                                                                                                                                   |
| `active`      | `boolean`                                                                                                           | Whether a repeating `effect` runs. Defaults to `true`. With `appear`, the symbol shows while `active` is `true`, and with `disappear`, it's hidden while `active` is `true`.                                                                                                                                                                                                                                                                                     |
| `effectscope` | `"byLayer" \| "wholeSymbol"`                                                                                        | Whether `effect` animates the symbol's layers one after another (`byLayer`) or the whole symbol at once (`wholeSymbol`). Without it, each effect uses its own default. `variableColor` always animates by layer.                                                                                                                                                                                                                                                 |

```svelte
<script lang="ts">
  let rings = $state(0);
  let shown = $state(true);
</script>

<vstack alignment="leading" spacing={20}>
  <hstack spacing={20} font="largeTitle">
    <sn-icon name="sf:heart" variant="circle fill" color="pink" />
    <sn-icon name="sf:wifi" value={0.5} label="Wi-Fi at half strength" />
    <sn-icon
      name="sf:cloud.sun.rain"
      rendering="palette"
      colors={["gray", "yellow", "blue"]}
    />
    <button onclick={() => rings++}>
      <sn-icon name="sf:bell" effect="bounce" trigger={rings} label="Ring" />
    </button>
    <button onclick={() => rings++}>
      <sn-icon name="sf:star" effect="scale" trigger={rings} label="Grow" />
    </button>
  </hstack>
  <p font="headline">Icon sets</p>
  <hstack spacing={20} font="largeTitle">
    <sn-icon name="favorite" label="Favorite" />
    <sn-icon name="lucide:heart" size={34} color="pink" label="Lucide heart" />
    <sn-icon
      name="lucide:star"
      size={34}
      strokewidth={1}
      color="orange"
      label="Lucide star, thin"
    />
    <sn-icon
      name="hugeicons:favourite"
      size={34}
      color="red"
      label="Hugeicons heart"
    />
    <sn-icon
      name="material-symbols:favorite"
      size={34}
      color="pink"
      label="Material Symbols heart"
    />
    <sn-icon name="app:logo" size={34} color="indigo" label="App logo" />
    <sn-icon
      name="lucide:heart"
      ios="sf:heart.fill"
      size={34}
      color="pink"
      label="Heart, with an SF Symbol on iOS"
    />
  </hstack>
  <hstack spacing={20}>
    <button testid="appear-toggle" onclick={() => (shown = !shown)}
      >Show or hide</button
    >
    <sn-icon
      testid="appear-symbol"
      name="sf:sparkles"
      font="largeTitle"
      color="#ff0000"
      effect="appear"
      active={shown}
      label="Sparkles"
    />
    <button onclick={() => rings++}>
      <sn-icon
        name="sf:square.stack.3d.up"
        font="largeTitle"
        effect="bounce"
        effectscope="byLayer"
        trigger={rings}
        label="Bounce each layer"
      />
    </button>
  </hstack>
</vstack>
```

### `sn-label`

A `Label` shows a title with an icon, which it takes from its `icon` attribute or an `sn-icon` child.

| Attribute | Type                                                         | Description                                                                                                                                                                                                |
| --------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`   | `string`                                                     | The title of the label.                                                                                                                                                                                    |
| `icon`    | `IconName`                                                   | The icon, as an icon name such as `lucide:inbox` or `sf:tray`, which the build resolves the same way as an `sn-icon`'s `name`. If you draw the icon yourself, put an `sn-icon` child in the label instead. |
| `src`     | `string`                                                     | The icon as an `asset:` URL of an image in the asset catalog, such as `asset:Logo`.                                                                                                                        |
| `variant` | `"automatic" \| "titleOnly" \| "iconOnly" \| "titleAndIcon"` | What the label shows: `automatic`, `titleOnly`, `iconOnly`, or `titleAndIcon`.                                                                                                                             |

```svelte
<vstack alignment="leading" spacing={12}>
  <sn-label title="Favorites" icon="sf:star.fill" />
  <sn-label title="Inbox" icon="lucide:inbox" />
  <sn-label title="Svelte Native" src="asset:Logo" />
  <sn-label title="Online">
    <sn-icon>
      <circleshape fill="green" width={10} height={10} />
    </sn-icon>
  </sn-label>
  <sn-label title="Alerts" icon="sf:bell" variant="iconOnly" />
</vstack>
```

### `iframe`

A `WKWebView` that shows the web page at `src`, or the HTML in `srcdoc`. It needs iOS 26 or later, and on earlier versions it stays empty and runs `onerror`.

| Attribute           | Type                                     | Description                                                                                                                                                                                        |
| ------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src`               | `string`                                 | The URL of the page, such as `https://example.com`, which must be a full `http` or `https` URL. Each time it changes, a new page loads.                                                            |
| `srcdoc`            | `string`                                 | HTML to show instead of a page from `src`, which loads again each time it changes, with `srcdoc` winning when both are set, as on the web.                                                         |
| `loading`           | `"eager" \| "lazy"`                      | When to load the page: `eager` (loads it right away) or `lazy` (waits until it's near the screen).                                                                                                 |
| `contentbackground` | `BarVisibility`                          | `hidden` or `false` removes the page's default background, so the element's own background shows through wherever the page is transparent, and the attribute also takes `automatic` and `visible`. |
| `onload`            | `EventHandler<Event, FrameElement>`      | Runs when the page finishes loading, with its URL and title in `currentTarget.contentDocument`.                                                                                                    |
| `onerror`           | `EventHandler<ErrorEvent, FrameElement>` | Runs with the error `message` when the page can't load, and it also runs when neither `src` nor `srcdoc` is set, when `src` isn't a full `http` or `https` URL, and on versions before iOS 26.     |

```svelte
<script lang="ts">
  const sources = ["html", "notes", "site"] as const;

  function page(title: string, heading: string, body: string): string {
    return `<!doctype html><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font: -apple-system-body; margin: 16px"><h1>${heading}</h1><p>${body}</p></body>`;
  }

  const pages = {
    html: page(
      "Welcome",
      "Hello from HTML",
      "This page is a string of HTML in the Svelte component, shown in a native WebView.",
    ),
    notes: page(
      "Notes",
      "Release notes",
      "Switching the picker swaps the srcdoc attribute and loads the new page in place.",
    ),
  };
  const absoluteBase = `<base href="https://example.com/docs/"><p id="out"></p><script>document.getElementById("out").textContent = "Absolute base: " + document.baseURI;<\/script>`;
  const relativeBase = `<base href="/docs/"><p id="out"></p><script>document.getElementById("out").textContent = "Relative base: " + document.baseURI;<\/script>`;

  let source: (typeof sources)[number] = $state("html");
  let status = $state("Loading…");
</script>

<form>
  <select
    value={source}
    variant="segmented"
    onchange={(event) => {
      source =
        sources.find((name) => name === event.currentTarget.value) ?? source;
      status = "Loading…";
    }}
  >
    <option value="html">HTML</option>
    <option value="notes">Notes</option>
    <option value="site">example.com</option>
  </select>
  <p testid="iframe-status" font="footnote" color="secondary">{status}</p>
  <iframe
    height={240}
    srcdoc={source === "site" ? undefined : pages[source]}
    src={source === "site" ? "https://example.com" : undefined}
    onload={(event) =>
      (status = `Loaded “${event.currentTarget.contentDocument?.title ?? ""}”`)}
    onerror={(event) => (status = event.message)}
  ></iframe>
  <iframe srcdoc={absoluteBase} height={60}></iframe>
  <iframe srcdoc={relativeBase} height={60}></iframe>
</form>
```

### `sn-empty`

A `ContentUnavailableView`: an empty state with a symbol, a title, a description, and optional action buttons.

| Attribute     | Type                      | Description                                                                           |
| ------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| `title`       | `string`                  | The title of the empty state.                                                         |
| `icon`        | `IconName`                | The icon shown above the title, as an icon name such as `sf:star`. _iOS-specific._    |
| `description` | `string`                  | Explanatory text shown below the title.                                               |
| `variant`     | `"automatic" \| "search"` | `search` shows the system's "No Results" message, and mentions `query` when it's set. |
| `query`       | `string`                  | The search text to mention in the `search` message.                                   |

```svelte
<sn-empty
  title="No favorites"
  icon="sf:star"
  description="Tap the star on any item to keep it here."
>
  <button variant="bordered">Browse items</button>
</sn-empty>
```

## Controls

### `button`

A `Button`: runs `onclick` when tapped.

| Attribute     | Type                                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onclick`     | `EventHandler<PointerEvent>`                                                                         | Runs when the user taps the element, and gives you the tap's position in the element's coordinates in `offsetX` and `offsetY`. The click bubbles up to the elements around it, except an element with its own `onclick`, which runs only when its own tap wins under `gesture`. On a span inside a `p`, `event.currentTarget.getBoundingClientRect()` and `getClientRects()` give you the span's bounds in window coordinates, so you can place a popover or a highlight next to it. Runs when the button is tapped. |
| `type`        | `"submit" \| "reset" \| "button"`                                                                    | What the button does in a `form`: `submit` submits it, `reset` resets it, and `button` does neither, but inside a `form` it defaults to `submit`.                                                                                                                                                                                                                                                                                                                                                                    |
| `name`        | `string`                                                                                             | The name that `new FormData(form, submitter)` gives the button's `value` when the button submits the form.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `value`       | `string`                                                                                             | The value that `new FormData(form, submitter)` records under the button's `name`.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `variant`     | `"automatic" \| "borderless" \| "plain" \| "bordered" \| "prominent" \| "glass" \| "glassProminent"` | The button style:`automatic`, `borderless` (the default), `plain`, `bordered`, `prominent`, `glass`, or `glassProminent`. The glass styles need iOS 26 and fall back to `bordered` and `prominent` on earlier versions.                                                                                                                                                                                                                                                                                              |
| `role`        | `"destructive" \| "cancel" \| "confirm" \| "close"`                                                  | The role of the button: `destructive` or `cancel`, or `confirm` and `close` on iOS 26 and later.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `bordershape` | `"automatic" \| "capsule" \| "roundedRectangle" \| "circle" \| number`                               | The shape of a bordered or glass button: `automatic`, `capsule`, `roundedRectangle`, `circle`, or a corner radius in points.                                                                                                                                                                                                                                                                                                                                                                                         |
| `repeat`      | `boolean`                                                                                            | Runs `onclick` again and again while the button is held down, as a stepper does.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `shortcut`    | `"default" \| "cancel" \| (string & {})`                                                             | A keyboard shortcut that triggers the button from a hardware keyboard, such as `cmd+s`, `cmd+shift+n`, or `escape`. Join modifiers (`cmd`, `shift`, `option`, and `ctrl`) and a key with `+`. `default` makes the button the default for the Return key, and `cancel` makes it the cancel button for the Escape key. On iPad, holding Command lists the shortcuts of buttons in menus and toolbars.                                                                                                                  |

```svelte
<script lang="ts">
  let count = $state(0);
</script>

<vstack spacing={12}>
  <p font="largeTitle" weight="bold">{count}</p>
  <button variant="prominent" onclick={() => count++}>Add one</button>
  <button
    variant="bordered"
    bordershape="capsule"
    repeat
    onclick={() => count++}
  >
    Hold to keep adding
  </button>
  <button variant="glass" role="destructive" onclick={() => (count = 0)}
    >Reset</button
  >
  <button
    pressed={{
      scale: 0.95,
      opacity: 0.8,
      colormultiply: "#dddddd",
      shadow: false,
      animation: "snappy",
    }}
    hovered={{
      brightness: 0.1,
      shadow: { color: "#00000033", radius: 8, y: 4 },
      animation: {
        type: "timingCurve",
        curve: [0.42, 0, 0.58, 1],
        duration: 200,
      },
    }}
    onclick={() => count++}
  >
    <p
      color="white"
      background="blue"
      radius={8}
      shadow={{ color: "#00000026", radius: 2, y: 1 }}
      padding={{ horizontal: 16, vertical: 8 }}
    >
      Press feedback
    </p>
  </button>
  <button onclick={() => count++}>
    <zstack>
      <hstack
        spacing={8}
        padding={{ horizontal: 16, vertical: 12 }}
        background="white"
        radius={12}
        shadow={{ color: "#00000033", radius: 6, y: 3 }}
        pressed={{ shadow: false }}
        hovered={{ lighten: 0.125 }}
      >
        <p color="black" pressed={{ color: "red" }}>Nested press</p>
        <sn-icon name="sf:arrow.right" hovered={{ offset: { x: 2 } }} />
      </hstack>
      <rectangle
        background="clear"
        radius={12}
        boxshadow={{ inset: true, y: 2, blur: 6, color: "#00000026" }}
        opacity={0}
        pressed={{ opacity: 1 }}
      />
    </zstack>
  </button>
  <p
    testid="untracked-press"
    padding
    font="caption"
    color="secondary"
    pressed={{ color: "red" }}
  >
    This text has pressed styles, but nothing tracks presses on it, so Debug
    builds show a warning on the left edge of the screen.
  </p>
</vstack>
```

### `sn-share`

A `ShareLink`: opens the share sheet for its `item` when tapped.

| Attribute | Type                                          | Description                                                                                                                                                                                               |
| --------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `item`    | `string \| Blob \| Array<string \| Blob>`     | What to share: a URL or text, a `File` or `Blob`, or an array of them to share together.                                                                                                                  |
| `preview` | `{ title?: string; image?: Blob \| string; }` | The title and image that the share sheet shows when you share one item. `image` takes a `File`, a `Blob`, or a `blob:` or `file:` URL. A file's preview shows its name, and a photo is used as the image. |
| `subject` | `string`                                      | The subject line of a shared email.                                                                                                                                                                       |
| `message` | `string`                                      | The message that is shared with the item.                                                                                                                                                                 |
| `title`   | `string`                                      | The text of the link. Use children instead to set a custom label.                                                                                                                                         |

```svelte
<script lang="ts">
  const notes = new File(["Buy milk\nCall Sam"], "Notes.txt", {
    type: "text/plain",
  });
  const swatch = new File(
    [
      Uint8Array.from(
        atob(
          "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR42mP4P5WBJMQwqmFUw/DVAADGVZQQuhZ5CgAAAABJRU5ErkJggg==",
        ),
        (character) => character.codePointAt(0) ?? 0,
      ),
    ],
    "Swatch.png",
    { type: "image/png" },
  );
</script>

<vstack spacing={16} alignment="leading">
  <sn-share
    item="https://svelte.dev"
    subject="Svelte"
    message="Have a look at Svelte."
  >
    <sn-label title="Share Svelte" icon="sf:square.and.arrow.up" />
  </sn-share>
  <sn-share
    testid="share-preview"
    item="https://svelte.dev"
    preview={{ title: "Svelte, in orange", image: swatch }}
    title="Share Svelte with a preview"
  />
  <sn-share testid="share-notes" item={notes} title="Share the notes" />
  <sn-share
    testid="share-all"
    item={[notes, swatch, "https://svelte.dev"]}
    title="Share the notes, the swatch, and the link"
  />
</vstack>
```

### `sn-menu`

A `Menu`: opens a menu of its children when tapped.

| Attribute         | Type                                            | Description                                                                                                                 |
| ----------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `title`           | `string`                                        | The menu shows its label with `symbol`, and a `label` child that holds no control replaces it when you want a custom label. |
| `icon`            | `IconName`                                      | The icon shown beside the title, as an icon name such as `sf:ellipsis.circle`. _iOS-specific._                              |
| `variant`         | `"automatic" \| "button" \| "borderlessButton"` | The menu button style: `automatic`, `button`, or `borderlessButton`.                                                        |
| `order`           | `"automatic" \| "fixed" \| "priority"`          | The order of the menu items: `automatic`, `fixed`, or `priority`.                                                           |
| `onprimaryaction` | `(event: CustomEvent<null>) => void`            | Runs when the menu is tapped, instead of opening it. A long press still opens the menu.                                     |

```svelte
<script lang="ts">
  let sort = $state<string | number>("name");
  let action = $state("none yet");
</script>

<vstack spacing={12}>
  <sn-menu title="Options" icon="sf:ellipsis.circle">
    <button onclick={() => (action = "Duplicate")}>
      <sn-label title="Duplicate" icon="sf:plus.square.on.square" />
    </button>
    <label>
      Sort by
      <select
        value={sort}
        onchange={(event) => (sort = event.currentTarget.value)}
      >
        <option value="name">Name</option>
        <option value="date" icon="lucide:calendar">Date</option>
      </select>
    </label>
    <sn-menu title="More">
      <button onclick={() => (action = "Archive")}>Archive</button>
    </sn-menu>
    <hr />
    <button role="destructive" onclick={() => (action = "Delete")}>
      <sn-label title="Delete" icon="sf:trash" />
    </button>
  </sn-menu>
  <p font="caption" color="secondary">Last action: {action}</p>
</vstack>
```

### `ios:tip`

A `TipView`: shows a TipKit tip inline, with a button that closes it.

| Attribute | Type  | Description      |
| --------- | ----- | ---------------- |
| `tip`     | `Tip` | The tip to show. |

```svelte
<script lang="ts">
  let action = $state("none");
  let saved = $state(false);
</script>

<vstack spacing={16} padding alignment="leading">
  <ios:tip
    testid="favorites-tip"
    tip={{
      id: "catalog-favorites",
      title: "Save favorites",
      message: "Tap the star to keep a page at the top of your list.",
      icon: "sf:star",
      actions: [{ id: "learn", title: "Learn more" }],
      invalidated: saved,
    }}
    ontipaction={({ detail: id }) => (action = id)}
  />
  <button variant="bordered" onclick={() => (saved = true)}>
    <sn-label title="Save to favorites" icon="sf:star"></sn-label>
  </button>
  <p testid="tip-action" font="footnote" color="secondary">Action: {action}</p>
</vstack>
```

### `input`

A `TextField` or `SecureField` is a form control for one line of text. Its `type` picks the keyboard, the autofill, and whether the text is hidden.

| Attribute           | Type                                                                                                                                                                                                                                                                                                                                               | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `disabled`          | `boolean`                                                                                                                                                                                                                                                                                                                                          | Disables every control inside the element. Turns the control off, so the user can't change it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `name`              | `string`                                                                                                                                                                                                                                                                                                                                           | The name of the control, which its `form`'s `onsubmit` data uses as the `name` key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `required`          | `boolean`                                                                                                                                                                                                                                                                                                                                          | Requires a value, so the `form` doesn't submit while the control is empty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `oninvalid`         | `EventHandler<Event, ControlElement>`                                                                                                                                                                                                                                                                                                              | Runs when the control fails its constraints at submit, which stops the `form` from submitting, with the message in the control's `validationMessage`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `value`             | `string \| number \| null \| `#${string}``                                                                                                                                                                                                                                                                                                         | The text in the field. Leave it out to let the field keep whatever the user types. The number in the field, which is `null` when the field is empty. The current value of the slider. The value that the `form`'s `onsubmit` data gets when the box is checked, which defaults to `on`. The value that the `form`'s `onsubmit` data gets when this button is picked. The picked value, in the format of `type`. The picked color, as `#rrggbb`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `bind:value`        | `string \| number \| null \| `#${string}``                                                                                                                                                                                                                                                                                                         | Keeps your state in sync with `value`, in both directions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `debounce`          | `number`                                                                                                                                                                                                                                                                                                                                           | Milliseconds to wait after the user stops typing before `oninput` runs. Defaults to 0, which runs it on every keystroke.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `oninput`           | `EventHandler<InputEvent, TextControlElement> \| EventHandler<InputEvent, NumberControlElement> \| EventHandler<Event, NumberControlElement> \| EventHandler<Event, CheckControlElement> \| EventHandler<Event, ValueControlElement<string>> \| EventHandler<Event, ValueControlElement<`#${string}`>> \| EventHandler<Event, FileControlElement>` | Runs on each keystroke, or after the `debounce` delay, with the new text in `currentTarget.value`. Runs on each change, with `currentTarget.valueAsNumber` as the number, or `NaN` when the field is empty or doesn't hold one. Runs while the user drags the slider, with the new value in `currentTarget.valueAsNumber`. Runs when the user checks or unchecks the box, with the new value in `currentTarget.checked`. Runs when the user picks this button, with its new value in `currentTarget.checked`. Runs on each change, with the new value in `currentTarget.value`. Runs on each change, with the hex color in `currentTarget.value`. Runs when the user picks files, with them in `currentTarget.files`.                                                                                                                                                                                                                                                                                                                                                          |
| `selection`         | `TextRange`                                                                                                                                                                                                                                                                                                                                        | The selected text, or the insertion point when `start` and `end` are equal. Set it to move the cursor or select part of the text, such as `{ start: 0, end: value.length }` to select everything.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `bind:selection`    | `TextRange`                                                                                                                                                                                                                                                                                                                                        | Keeps your state in sync with `selection`, in both directions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onselectionchange` | `EventHandler<Event, TextControlElement>`                                                                                                                                                                                                                                                                                                          | Runs when the user moves the insertion point or changes the selection, with the new range in `currentTarget.selectionStart` and `selectionEnd`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `placeholder`       | `string`                                                                                                                                                                                                                                                                                                                                           | The text shown while the control is empty. The text shown in the field while it's empty.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `placeholdercolor`  | `ShapeStyle`                                                                                                                                                                                                                                                                                                                                       | Sets the color of the placeholder text, such as a named color or a CSS color. If you leave it out, the placeholder uses the system's secondary color.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `readonly`          | `boolean`                                                                                                                                                                                                                                                                                                                                          | Lets the user read, select, and copy the text but not change it, and as on the web, a read-only control skips validation. Lets the user read and copy the number but not change it, and as on the web, a read-only control skips validation. Shows the value as text that the user can read but not change, and as on the web, a read-only control skips validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `autocomplete`      | `FullAutoFill`                                                                                                                                                                                                                                                                                                                                     | What the text is, such as `email`, `username`, `current-password`, `new-password`, or `one-time-code`, so the system can offer autofill.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `autocapitalize`    | `"off" \| "none" \| "on" \| "sentences" \| "words" \| "characters"`                                                                                                                                                                                                                                                                                | Sets how the text is capitalized: `off` or `none`, `on` or `sentences`, `words`, or `characters`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `autocorrect`       | `"on" \| "off"`                                                                                                                                                                                                                                                                                                                                    | Whether autocorrection is on: `on` or `off`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `inputmode`         | `"text" \| "decimal" \| "numeric" \| "tel" \| "search" \| "email" \| "url"`                                                                                                                                                                                                                                                                        | Sets the keyboard to show: `text`, `decimal`, `numeric`, `tel`, `search`, `email`, or `url`. The `type` of an `input` already picks a keyboard, so set this only when you want to override it. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `enterkeyhint`      | `"enter" \| "done" \| "go" \| "next" \| "search" \| "send"`                                                                                                                                                                                                                                                                                        | The label on the Return key: `enter`, `done`, `go`, `next`, `search`, or `send`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `minlength`         | `number`                                                                                                                                                                                                                                                                                                                                           | The fewest characters the text can have to pass validation.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `maxlength`         | `number`                                                                                                                                                                                                                                                                                                                                           | The most characters the user can type.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `donelabel`         | `string`                                                                                                                                                                                                                                                                                                                                           | Shows a button with this label above the keyboard while the control has focus, such as `Done`, where tapping it hides the keyboard. _iOS-specific._ Shows a button with this label above the keyboard while the field has focus, such as `Done`, where tapping it hides the keyboard, which matters for number keyboards that have no Return key. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `pattern`           | `string`                                                                                                                                                                                                                                                                                                                                           | A regular expression that the whole text must match to pass validation, such as `[A-Z]{3}`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `variant`           | `FieldVariant \| "automatic" \| "compact" \| "graphical" \| "wheel"`                                                                                                                                                                                                                                                                               | The look of the field: `automatic`, `plain`, or `roundedBorder`. The look of the picker: `automatic`, `compact`, `graphical`, or `wheel`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `onchange`          | `EventHandler<Event, TextControlElement> \| EventHandler<Event, NumberControlElement> \| EventHandler<Event, CheckControlElement> \| EventHandler<Event, ValueControlElement<string>> \| EventHandler<Event, ValueControlElement<`#${string}`>> \| EventHandler<Event, FileControlElement>`                                                        | Runs when the user presses Return or leaves the field after changing the text. Runs when the user presses Return or leaves the field. Runs when the user lets go of the slider, with the final value in `currentTarget.valueAsNumber`. Runs when the user checks or unchecks the box, with the new value in `currentTarget.checked`. Runs when the user picks this button, with its new value in `currentTarget.checked`. Runs when the user picks a value, with the new value in `currentTarget.value`. Runs when the user picks a color, with the hex color in `currentTarget.value`. Runs when the user picks files, with them in `currentTarget.files`.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `type`              | `"text" \| "email" \| "search" \| "tel" \| "url" \| "password" \| "number" \| "range" \| "checkbox" \| "radio" \| "date" \| "time" \| "datetime-local" \| "month" \| "week" \| "color" \| "file"`                                                                                                                                                  | The kind of text: `text`, `email`, `search`, `tel`, or `url`. Hides what the user types, and a password field doesn't report its selection, because the system's secure field doesn't expose one. A number field, with a stepper beside it. A slider that lets the user pick a number between `min` and `max`. A `Toggle` that the user turns on or off. One choice in a group of radio buttons: every button in the group takes the same `name`, with `checked` set on the one that's picked. A date, time, or month picker, which uses the value format of its `type`: `date` as `YYYY-MM-DD`, `time` as `HH:mm`, `datetime-local` as `YYYY-MM-DDTHH:mm`, `month` as `YYYY-MM`, or `week` as `YYYY-Www`. A `ColorPicker` that lets the user pick a color, as a hex string. A button that opens a picker: the photo library when every `accept` type is an image or video type, such as `image/*`, and the system's file browser for anything else. The picked files arrive in `currentTarget.files`, and the button shows their names beside it, just as it does on the web. |
| `min`               | `number \| string`                                                                                                                                                                                                                                                                                                                                 | The lowest number that passes validation, which is also the stepper's lower limit. The lowest value, which defaults to 0. The earliest value the user can pick, in the format of `type`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `max`               | `number \| string`                                                                                                                                                                                                                                                                                                                                 | The highest number that passes validation, which is also the stepper's upper limit. The highest value, which defaults to 100. The latest value the user can pick, in the format of `type`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `step`              | `number \| "any"`                                                                                                                                                                                                                                                                                                                                  | The amount that each stepper press adds or subtracts, which defaults to 1. Set it to `any` to allow any number. Snaps the value to multiples of this number, which defaults to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `format`            | `NumberFormat`                                                                                                                                                                                                                                                                                                                                     | How the number is shown and parsed, with the `Intl.NumberFormatOptions` names: `style` as `decimal`, `percent`, or `currency`, with `currency` such as `USD`, and the fraction digit bounds. Text that doesn't parse under it makes the field invalid at submit.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `checked`           | `boolean`                                                                                                                                                                                                                                                                                                                                          | Whether the box is checked. Whether this button is picked, which your state decides, so set it on every button in the group.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `bind:checked`      | `boolean`                                                                                                                                                                                                                                                                                                                                          | Keeps your state in sync with `checked`, in both directions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `switch`            | `boolean`                                                                                                                                                                                                                                                                                                                                          | Draws the box as a switch, which forms already do by default, so this matters only where the default is a checkbox. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `accept`            | `string`                                                                                                                                                                                                                                                                                                                                           | The kinds of file the user can pick, given as a comma-separated list of MIME types such as `image/*` or `application/pdf`, file extensions such as `.csv`, or uniform type identifiers such as `public.json`, with any file allowed when you leave it out.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `multiple`          | `boolean`                                                                                                                                                                                                                                                                                                                                          | Lets the user pick more than one file.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `capture`           | `boolean \| "user" \| "environment"`                                                                                                                                                                                                                                                                                                               | Opens the camera instead of the photo library when `accept` takes only images or videos and the device has a camera: `user` for the front camera, and `environment` or no value for the back one (the app's `Info.plist` also needs an `NSCameraUsageDescription`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `files`             | `FileList \| null`                                                                                                                                                                                                                                                                                                                                 | The picked files, which you can clear by setting it to `null`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `bind:files`        | `FileList \| null`                                                                                                                                                                                                                                                                                                                                 | Keeps your state in sync with the picked files.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `oncancel`          | `EventHandler<Event, FileControlElement>`                                                                                                                                                                                                                                                                                                          | Runs when the user closes the picker without picking anything.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

```svelte
<script lang="ts">
  let email = $state("");
  let code = $state("");
  let bio = $state("");
  let saved = $state("");
  let secret = $state("");
  let search = $state("");
  let status = $state("");
</script>

<form onsubmit={() => (status = "Submitted")}>
  <input
    type="email"
    placeholder="Email"
    autocomplete="email"
    autocapitalize="none"
    autocorrect="off"
    enterkeyhint="next"
    value={email}
    oninput={(event) => (email = event.currentTarget.value)}
  />
  <input
    placeholder="Code"
    autocapitalize="characters"
    minlength={4}
    maxlength={4}
    value={code}
    oninput={(event) => (code = event.currentTarget.value.toUpperCase())}
  />
  <input
    placeholder="Secret"
    type="password"
    autocomplete="new-password"
    value={secret}
    oninput={(event) => (secret = event.currentTarget.value)}
  />
  <input
    type="search"
    placeholder="Search"
    enterkeyhint="search"
    value={search}
    oninput={(event) => (search = event.currentTarget.value)}
  />
  <input
    type="url"
    placeholder="Website"
    required
    pattern="https://.*"
    oninvalid={(event) => (status = event.currentTarget.validationMessage)}
  />
  <input
    placeholder="Bio"
    debounce={1000}
    value={bio}
    oninput={(event) => (bio = event.currentTarget.value)}
  />
  <button type="button" onclick={() => (saved = bio)}>Save bio</button>
  <p>Saved bio: {saved}</p>
  <button>Sign up</button>
  {#if status !== ""}
    <p>Status: {status}</p>
  {/if}
</form>
```

### `progress`

A `ProgressView`: shows a bar filled to `value` out of `max`, or a spinner when there's no `value`.

| Attribute | Type     | Description                                                   |
| --------- | -------- | ------------------------------------------------------------- |
| `value`   | `number` | The progress so far, up to `max`. Leave it out for a spinner. |
| `max`     | `number` | The value that means complete. Defaults to 1.                 |

```svelte
<script lang="ts">
  let uploaded = $state(3);
</script>

<vstack spacing={16} padding>
  <progress value={uploaded} max={10}>
    <p>{uploaded} of 10 files</p>
  </progress>
  <button variant="bordered" onclick={() => (uploaded = (uploaded + 1) % 11)}>
    Upload one more
  </button>
  <progress>
    <p>Loading</p>
  </progress>
</vstack>
```

### `meter`

A `meter` shows a value between `min` and `max` on a circular or linear scale.

| Attribute  | Type                                                                              | Description                                                                                  |
| ---------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `value`    | `number`                                                                          | The current value, kept between `min` and `max`.                                             |
| `min`      | `number`                                                                          | The lowest value. Defaults to 0.                                                             |
| `max`      | `number`                                                                          | The highest value. Defaults to 1.                                                            |
| `current`  | `string`                                                                          | Short text shown for the current value.                                                      |
| `minlabel` | `string`                                                                          | Short text that appears at the low end of the meter.                                         |
| `maxlabel` | `string`                                                                          | Short text that appears at the high end of the meter.                                        |
| `variant`  | `"automatic" \| "circular" \| "circularCapacity" \| "linear" \| "linearCapacity"` | The meter style: `automatic`, `circular`, `circularCapacity`, `linear`, or `linearCapacity`. |

```svelte
<hstack spacing={24} padding>
  <meter value={0.7} variant="circularCapacity" current="70%">
    <p>Battery</p>
  </meter>
  <meter
    value={21}
    min={0}
    max={40}
    variant="circular"
    current="21°"
    minlabel="0"
    maxlabel="40"
  >
    <p>Temperature</p>
  </meter>
  <meter value={0.4} variant="linearCapacity" width={120}>
    <p>Storage</p>
  </meter>
</hstack>
```

## Text input

### `textarea`

A `TextEditor`: an editable area for many lines of text that scrolls. Give it a `height`.

| Attribute                 | Type                                                                        | Description                                                                                                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `disabled`                | `boolean`                                                                   | Disables every control inside the element. Turns the control off, so the user can't change it.                                                                                                                 |
| `name`                    | `string`                                                                    | The name of the control, which its `form`'s `onsubmit` data uses as the `name` key.                                                                                                                            |
| `required`                | `boolean`                                                                   | Requires a value, so the `form` doesn't submit while the control is empty.                                                                                                                                     |
| `oninvalid`               | `EventHandler<Event, ControlElement>`                                       | Runs when the control fails its constraints at submit, which stops the `form` from submitting, with the message in the control's `validationMessage`.                                                          |
| `value`                   | `string`                                                                    | The text in the field. Leave it out to let the field keep whatever the user types.                                                                                                                             |
| `bind:value`              | `string`                                                                    | Keeps your state in sync with `value`, in both directions.                                                                                                                                                     |
| `debounce`                | `number`                                                                    | Milliseconds to wait after the user stops typing before `oninput` runs. Defaults to 0, which runs it on every keystroke.                                                                                       |
| `oninput`                 | `EventHandler<InputEvent, TextControlElement>`                              | Runs on each keystroke, or after the `debounce` delay, with the new text in `currentTarget.value`.                                                                                                             |
| `selection`               | `TextRange`                                                                 | The selected text, or the insertion point when `start` and `end` are equal. Set it to move the cursor or select part of the text, such as `{ start: 0, end: value.length }` to select everything.              |
| `bind:selection`          | `TextRange`                                                                 | Keeps your state in sync with `selection`, in both directions.                                                                                                                                                 |
| `onselectionchange`       | `EventHandler<Event, TextControlElement>`                                   | Runs when the user moves the insertion point or changes the selection, with the new range in `currentTarget.selectionStart` and `selectionEnd`.                                                                |
| `placeholder`             | `string`                                                                    | The text shown while the control is empty.                                                                                                                                                                     |
| `placeholdercolor`        | `ShapeStyle`                                                                | Sets the color of the placeholder text, such as a named color or a CSS color. If you leave it out, the placeholder uses the system's secondary color.                                                          |
| `readonly`                | `boolean`                                                                   | Lets the user read, select, and copy the text but not change it, and as on the web, a read-only control skips validation.                                                                                      |
| `autocomplete`            | `FullAutoFill`                                                              | What the text is, such as `email`, `username`, `current-password`, `new-password`, or `one-time-code`, so the system can offer autofill.                                                                       |
| `autocapitalize`          | `"off" \| "none" \| "on" \| "sentences" \| "words" \| "characters"`         | Sets how the text is capitalized: `off` or `none`, `on` or `sentences`, `words`, or `characters`.                                                                                                              |
| `autocorrect`             | `"on" \| "off"`                                                             | Whether autocorrection is on: `on` or `off`.                                                                                                                                                                   |
| `inputmode`               | `"text" \| "decimal" \| "numeric" \| "tel" \| "search" \| "email" \| "url"` | Sets the keyboard to show: `text`, `decimal`, `numeric`, `tel`, `search`, `email`, or `url`. The `type` of an `input` already picks a keyboard, so set this only when you want to override it. _iOS-specific._ |
| `enterkeyhint`            | `"enter" \| "done" \| "go" \| "next" \| "search" \| "send"`                 | The label on the Return key: `enter`, `done`, `go`, `next`, `search`, or `send`.                                                                                                                               |
| `minlength`               | `number`                                                                    | The fewest characters the text can have to pass validation.                                                                                                                                                    |
| `maxlength`               | `number`                                                                    | The most characters the user can type.                                                                                                                                                                         |
| `donelabel`               | `string`                                                                    | Shows a button with this label above the keyboard while the control has focus, such as `Done`, where tapping it hides the keyboard. _iOS-specific._                                                            |
| `scrollcontentbackground` | `BarVisibility`                                                             | `hidden` or `false` removes the editor's system background so the element's own background shows through, like SwiftUI's `scrollContentBackground(.hidden)`. Also takes `automatic` and `visible`.             |
| `onchange`                | `EventHandler<Event, TextControlElement>`                                   | Runs when the editor loses focus after the user changed the text.                                                                                                                                              |

```svelte
<script lang="ts">
  import type { TextRange } from "@sveltenative/swiftui";

  let notes = $state("");
  let selection = $state<TextRange>({ start: 0, end: 0 });

  function sign() {
    const signature = "Ada";
    notes =
      notes.slice(0, selection.start) + signature + notes.slice(selection.end);
    const end = selection.start + signature.length;
    selection = { start: end, end };
  }
</script>

<form>
  <sn-section header="Notes" footer="{notes.length} characters">
    <textarea
      testid="notes"
      aria-label="Notes"
      bind:value={notes}
      bind:selection
      height={160}
    />
    <p testid="notes-selection" color="secondary">
      {selection.start === selection.end
        ? `Cursor at ${selection.start}`
        : `Selected ${selection.start} to ${selection.end}`}
    </p>
  </sn-section>
  <sn-section>
    <button onclick={() => (selection = { start: 0, end: 0 })}
      >Move to the start</button
    >
    <button onclick={() => (selection = { start: 0, end: notes.length })}
      >Select all</button
    >
    <button onclick={sign}>Insert a signature</button>
  </sn-section>
</form>
```

## Pickers

### `select`

A `Picker` that lets the user choose one `option`, or several when `multiple` is set, which you can wrap in a `label` to give the row a title.

| Attribute    | Type                                                                          | Description                                                                                                                                                                                                                                                  |
| ------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `disabled`   | `boolean`                                                                     | Disables every control inside the element. Turns the control off, so the user can't change it.                                                                                                                                                               |
| `name`       | `string`                                                                      | The name of the control, which its `form`'s `onsubmit` data uses as the `name` key.                                                                                                                                                                          |
| `required`   | `boolean`                                                                     | Requires a value, so the `form` doesn't submit while the control is empty.                                                                                                                                                                                   |
| `oninvalid`  | `EventHandler<Event, ControlElement>`                                         | Runs when the control fails its constraints at submit, which stops the `form` from submitting, with the message in the control's `validationMessage`.                                                                                                        |
| `multiple`   | `false \| true`                                                               | Leave it out, or set it to `false`, to let the user choose one option. Set it to `true` to let the user choose several options.                                                                                                                              |
| `value`      | `string \| number \| Array<string \| number>`                                 | The `value` of the selected `option`. The `value`s of the selected `option`s, in the order of the options.                                                                                                                                                   |
| `bind:value` | `string \| number \| Array<string \| number>`                                 | Keeps your state in sync with `value`, in both directions.                                                                                                                                                                                                   |
| `variant`    | `"automatic" \| "menu" \| "segmented" \| "wheel" \| "inline" \| "navigation"` | The look of the picker: `automatic`, `menu`, `segmented`, `wheel`, `inline`, or `navigation`. `navigation` opens the options on their own screen, so the picker needs to be inside an `sn-stack`. The look of the picker: `inline`, `menu`, or `navigation`. |
| `oninput`    | `EventHandler<Event, SelectElement>`                                          | Runs on each change, with the new `value` in `currentTarget.value`. Runs on each change, with the selected options in `currentTarget.selectedOptions`.                                                                                                       |
| `onchange`   | `EventHandler<Event, SelectElement>`                                          | Runs when the user picks an option, with the new `value` in `currentTarget.value`. Runs when the selection changes, with the selected options in `currentTarget.selectedOptions`.                                                                            |

```svelte
<script lang="ts">
  let fruit = $state("apple");
  let sizes: Array<string> = $state(["m"]);
  let sort = $state<string | number>("name");
</script>

<form>
  <label>
    Fruit
    <select
      value={fruit}
      onchange={(event) => (fruit = String(event.currentTarget.value))}
    >
      <optgroup label="Pomes">
        <option value="apple">Apple</option>
        <option value="pear">Pear</option>
      </optgroup>
      <option value="plum" disabled>Plum (out of season)</option>
    </select>
  </label>
  <label>
    Sizes
    <select
      multiple
      value={sizes}
      onchange={(event) =>
        (sizes = event.currentTarget.selectedOptions.map((option) =>
          String(option.value),
        ))}
    >
      <option value="s">Small</option>
      <option value="m">Medium</option>
      <option value="l">Large</option>
    </select>
  </label>
  <label>
    Sort
    <select bind:value={sort} variant="segmented">
      <option value="name">Name</option>
      <option value="date">Date</option>
    </select>
  </label>
  <p>{fruit}, {sizes.join(", ")}, {sort}</p>
</form>
```

### `sn-date-picker`

Shows a calendar where the user picks one day, or several days when `multiple` is set.

| Attribute    | Type                                                                                      | Description                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `min`        | `Date \| string`                                                                          | The earliest day the user can pick, as a `Date` or an ISO 8601 string.                                                                                    |
| `max`        | `Date \| string`                                                                          | The latest day the user can pick, as a `Date` or an ISO 8601 string.                                                                                      |
| `multiple`   | `false \| true`                                                                           | Leave it out, or set it to `false`, to pick one day. Set it to `true` to let the user tap several days on and off, as a `MultiDatePicker`.                |
| `value`      | `string \| Array<string>`                                                                 | The picked day as a `YYYY-MM-DD` string that doesn't depend on the time zone. The picked days as `YYYY-MM-DD` strings that don't depend on the time zone. |
| `bind:value` | `string \| Array<string>`                                                                 | Keeps your state in sync with `value`, in both directions.                                                                                                |
| `onchange`   | `((event: CustomEvent<string>) => void) \| ((event: CustomEvent<Array<string>>) => void)` | Runs with the day when the user picks one. Runs when the user taps a day on or off, with the new array of days.                                           |

```svelte
<script lang="ts">
  let day = $state("");
  let days: Array<string> = $state([]);
</script>

<form>
  <sn-date-picker testid="pickup-calendar" bind:value={day}>
    <p>Pickup day</p>
  </sn-date-picker>
  <p testid="pickup-day" color="secondary">
    Pickup: {day === "" ? "none" : day}
  </p>
  <sn-date-picker
    testid="delivery-calendar"
    multiple
    value={days}
    onchange={({ detail: value }) => (days = value)}
  >
    <p>Delivery days</p>
  </sn-date-picker>
  <p testid="delivery-days" color="secondary">
    {days.length}
    {days.length === 1 ? "day" : "days"} picked
  </p>
</form>
```

## Shapes

### `rectangle`

A `Rectangle` shape.

| Attribute      | Type                            | Description                                                                                                                             |
| -------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`         | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                           |
| `stroke`       | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                         |
| `strokeborder` | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. |
| `linewidth`    | `number`                        | The width of the outline in points. Defaults to 1.                                                                                      |
| `linecap`      | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                          |
| `linejoin`     | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                       |
| `dash`         | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                          |
| `dashphase`    | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                     |
| `fillrule`     | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                          |

```svelte
<rectangle
  fill={{
    linear: ["teal", "blue"],
    start: "topLeading",
    end: "bottomTrailing",
  }}
  width={160}
  height={100}
/>
```

### `roundedrectangle`

A `RoundedRectangle` shape.

| Attribute      | Type                            | Description                                                                                                                             |
| -------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`         | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                           |
| `stroke`       | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                         |
| `strokeborder` | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. |
| `linewidth`    | `number`                        | The width of the outline in points. Defaults to 1.                                                                                      |
| `linecap`      | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                          |
| `linejoin`     | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                       |
| `dash`         | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                          |
| `dashphase`    | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                     |
| `fillrule`     | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                          |
| `cornerradius` | `number`                        | The corner radius in points. Defaults to 8.                                                                                             |

```svelte
<vstack spacing={16}>
  <roundedrectangle
    cornerradius={16}
    fill="secondarySystemBackground"
    stroke="separator"
    linewidth={2}
    width={160}
    height={100}
  />
  <roundedrectangle
    testid="mesh-rectangle"
    aria-label="Mesh gradient"
    cornerradius={16}
    fill={{
      mesh: [
        "#ff3b30",
        "#ff9500",
        "#ffcc00",
        "#af52de",
        "#ffffff",
        "#34c759",
        "#5856d6",
        "#007aff",
        "#5ac8fa",
      ],
      width: 3,
      points: [
        [0, 0],
        [0.5, 0],
        [1, 0],
        [0, 0.5],
        [0.65, 0.35],
        [1, 0.5],
        [0, 1],
        [0.5, 1],
        [1, 1],
      ],
    }}
    width={160}
    height={100}
  />
</vstack>
```

### `unevenroundedrectangle`

An `UnevenRoundedRectangle` shape, with its own radius for each corner.

| Attribute        | Type                            | Description                                                                                                                             |
| ---------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`           | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                           |
| `stroke`         | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                         |
| `strokeborder`   | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. |
| `linewidth`      | `number`                        | The width of the outline in points. Defaults to 1.                                                                                      |
| `linecap`        | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                          |
| `linejoin`       | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                       |
| `dash`           | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                          |
| `dashphase`      | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                     |
| `fillrule`       | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                          |
| `topleading`     | `number`                        | The radius in points of the top leading corner. Defaults to 0.                                                                          |
| `toptrailing`    | `number`                        | The radius in points of the top trailing corner. Defaults to 0.                                                                         |
| `bottomleading`  | `number`                        | The radius in points of the bottom leading corner. Defaults to 0.                                                                       |
| `bottomtrailing` | `number`                        | The radius in points of the bottom trailing corner. Defaults to 0.                                                                      |

```svelte
<unevenroundedrectangle
  topleading={32}
  bottomtrailing={32}
  fill="purple"
  width={160}
  height={100}
/>
```

### `circleshape`

A `Circle` shape.

| Attribute      | Type                            | Description                                                                                                                             |
| -------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`         | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                           |
| `stroke`       | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                         |
| `strokeborder` | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. |
| `linewidth`    | `number`                        | The width of the outline in points. Defaults to 1.                                                                                      |
| `linecap`      | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                          |
| `linejoin`     | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                       |
| `dash`         | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                          |
| `dashphase`    | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                     |
| `fillrule`     | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                          |

```svelte
<hstack spacing={16}>
  <circleshape
    stroke="teal"
    linewidth={4}
    linecap="round"
    dash={[8, 6]}
    width={100}
    height={100}
  />
  <circleshape strokeborder="teal" linewidth={4} width={100} height={100} />
</hstack>
```

### `ellipseshape`

An `Ellipse` shape.

| Attribute      | Type                            | Description                                                                                                                             |
| -------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`         | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                           |
| `stroke`       | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                         |
| `strokeborder` | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. |
| `linewidth`    | `number`                        | The width of the outline in points. Defaults to 1.                                                                                      |
| `linecap`      | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                          |
| `linejoin`     | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                       |
| `dash`         | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                          |
| `dashphase`    | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                     |
| `fillrule`     | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                          |

```svelte
<ellipseshape fill="orange.gradient" width={160} height={90} />
```

### `capsule`

A `Capsule` shape, with fully rounded ends.

| Attribute      | Type                            | Description                                                                                                                             |
| -------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`         | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                           |
| `stroke`       | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                         |
| `strokeborder` | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`. |
| `linewidth`    | `number`                        | The width of the outline in points. Defaults to 1.                                                                                      |
| `linecap`      | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                          |
| `linejoin`     | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                       |
| `dash`         | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                          |
| `dashphase`    | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                     |
| `fillrule`     | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                          |

```svelte
<capsule fill="green" width={160} height={44}>
  <overlay>
    <p color="white" weight="semibold">Capsule</p>
  </overlay>
</capsule>
```

### `pathshape`

A `Path` shape drawn from SVG path data.

| Attribute      | Type                            | Description                                                                                                                              |
| -------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `fill`         | `ShapeStyle`                    | The fill style of the shape. Without `fill` or `stroke`, the shape uses the foreground style.                                            |
| `stroke`       | `ShapeStyle`                    | The style of the shape's outline, centered on the shape's edge.                                                                          |
| `strokeborder` | `ShapeStyle`                    | The style of the shape's outline, drawn inside the shape's edge, so the outline stays within the frame. Takes precedence over `stroke`.  |
| `linewidth`    | `number`                        | The width of the outline in points. Defaults to 1.                                                                                       |
| `linecap`      | `"butt" \| "round" \| "square"` | The shape of the outline's ends: `butt`, `round`, or `square`.                                                                           |
| `linejoin`     | `"miter" \| "round" \| "bevel"` | The shape of the outline's corners: `miter`, `round`, or `bevel`.                                                                        |
| `dash`         | `Array<number>`                 | The lengths in points of the dashes and gaps in the outline, such as `[5, 3]`.                                                           |
| `dashphase`    | `number`                        | The offset in points into the dash pattern where the outline starts. Defaults to 0.                                                      |
| `fillrule`     | `"nonzero" \| "evenodd"`        | How the fill decides which areas are inside the shape: `nonzero` or `evenodd`.                                                           |
| `d`            | `string`                        | SVG path data for the shape. Every path command is supported, including arcs.                                                            |
| `viewBox`      | `string`                        | The SVG `viewBox`, such as `0 0 24 24`. With it, the path scales to fit the frame. Without it, the path is drawn at its own coordinates. |

```svelte
<pathshape
  d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"
  viewBox="0 0 24 24"
  fill="yellow"
  stroke="orange"
  linejoin="round"
  width={100}
  height={100}
/>
```

### `canvasview`

A `Canvas` that draws its SVG children, such as `path`, `rect`, `circle`, and `text`, in one pass, the same way an `svg` does. It fills the space it's offered, like SwiftUI's `Canvas`, and draws in points from its top-left corner. To give several children the same `fill` or `stroke`, wrap them in a `g`.

| Attribute | Type     | Description                                                                                                                                                              |
| --------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `viewBox` | `string` | The coordinates of the drawing, such as `0 0 100 100`. They scale to fit the canvas, keep their aspect ratio, and are centered. Without it, the children draw in points. |

```svelte
<script lang="ts">
  const golden = Math.PI * (3 - Math.sqrt(5));
  const dots = Array.from({ length: 500 }, (_, index) => {
    const radius = 5.6 * Math.sqrt(index);
    const angle = index * golden;
    return {
      color: `hsl(${(index * 0.6) % 360} 80% 55%)` as const,
      index,
      size: 2 + index / 160,
      x: 130 + radius * Math.cos(angle),
      y: 130 + radius * Math.sin(angle),
    };
  });
</script>

<vstack alignment="leading" spacing={12} padding>
  <p font="title" weight="bold">Canvas</p>
  <canvasview testid="sunflower-canvas" height={260} viewBox="0 0 260 260">
    <title>A sunflower made of 500 dots</title>
    {#each dots as dot (dot.index)}
      <circle cx={dot.x} cy={dot.y} r={dot.size} fill={dot.color} />
    {/each}
  </canvasview>
  <p font="caption" color="secondary">
    500 circles, drawn in one pass by a single Canvas.
  </p>
</vstack>
```

## Layers and Liquid Glass

### `background`

The background of its parent element, drawn behind the parent at its size. The parent's opacity and transforms apply to it too, but its clip shape, border, and shadow don't.

| Attribute   | Type             | Description                                                                                                                                                                                                                                       |
| ----------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alignment` | `LayerAlignment` | Where the background sits, such as `center` (the default) or a corner such as `bottomTrailing`.                                                                                                                                                   |
| `anchor`    | `string`         | The name of an anchor that a native component inside the parent publishes with `.svelteAnchor(name)`. The background then sits behind that part of the component, with `alignment` applied within it, and shows nothing until the anchor appears. |

This element doesn't take modifiers.

```svelte
<vstack padding={24}>
  <p font="title2" weight="bold" color="white">Background</p>
  <background>
    <roundedrectangle
      fill={{ linear: ["pink", "orange"], start: "leading", end: "trailing" }}
      cornerradius={16}
    />
  </background>
</vstack>
```

### `overlay`

The overlay of its parent element, drawn in front of the parent at its size. The parent's opacity and transforms apply to it too, but its clip shape, border, and shadow don't.

| Attribute   | Type             | Description                                                                                                                                                                                                                                     |
| ----------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alignment` | `LayerAlignment` | Where the overlay sits, such as `center` (the default) or a corner such as `bottomTrailing`.                                                                                                                                                    |
| `anchor`    | `string`         | The name of an anchor that a native component inside the parent publishes with `.svelteAnchor(name)`. The overlay then sits against that part of the component, with `alignment` applied within it, and shows nothing until the anchor appears. |

This element doesn't take modifiers.

```svelte
<zstack>
  <img
    src="asset:Logo"
    fit="fit"
    width={96}
    height={96}
    alt="Svelte Native logo"
  />
  <overlay alignment="topTrailing">
    <p
      font="caption"
      weight="bold"
      color="white"
      padding={{ horizontal: 6, vertical: 2 }}
      background="red"
      clipshape="capsule"
    >
      3
    </p>
  </overlay>
</zstack>
```

### `maskview`

The mask of its parent element: the parent is masked by this element's content.

| Attribute   | Type             | Description                                                               |
| ----------- | ---------------- | ------------------------------------------------------------------------- |
| `alignment` | `LayerAlignment` | Where the mask sits relative to the parent, such as `center` or `bottom`. |

This element doesn't take modifiers.

```svelte
<rectangle
  fill={{ linear: ["red", "purple"], start: "top", end: "bottom" }}
  width={120}
  height={120}
>
  <maskview>
    <sn-icon name="sf:heart.fill" size={110} />
  </maskview>
</rectangle>
```

### `ios:glass-effect`

A `GlassEffectContainer`: renders the Liquid Glass of its children together on iOS 26 and later. _iOS-specific._

| Attribute | Type     | Description                                                         |
| --------- | -------- | ------------------------------------------------------------------- |
| `spacing` | `number` | The distance in points at which nearby glass shapes blend into one. |

```svelte
<zstack
  padding={32}
  background={{
    linear: ["teal", "indigo"],
    start: "topLeading",
    end: "bottomTrailing",
  }}
  radius={24}
>
  <ios:glass-effect spacing={24}>
    <hstack spacing={24}>
      <sn-icon
        name="sf:scribble.variable"
        font="title"
        width={64}
        height={64}
        glasseffect
      />
      <sn-icon
        name="sf:eraser.fill"
        font="title"
        width={64}
        height={64}
        glasseffect
      />
      <sn-icon
        name="sf:paintbrush.fill"
        font="title"
        width={64}
        height={64}
        glasseffect
      />
    </hstack>
  </ios:glass-effect>
</zstack>
```

## HTML and SVG

Besides its own elements, Svelte Native draws the HTML and SVG elements below, and each one takes only the attributes in its table. With `svelteOptions.namespace` set to `svelteNative` in `tsconfig.json`, as the template sets it, `svelte-check` reports any other HTML or SVG element or attribute. Most HTML elements also take the modifiers. The elements inside an `svg` take only their SVG attributes, and an `svg` passes its own presentation attributes, such as `fill` and `stroke`, down to them.

### `a`

A link inside an `svg` is a group, but elsewhere it pushes its screen through the file router, as in SvelteKit, when it points at a route `href` or at a web URL on one of the router's `hosts`, and it opens any other URL through the system.

| Attribute                     | Type                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `style`                       | `string`                                                                             | CSS declarations, such as `padding: 8px; background-color: #eee`, that set this element's attributes. A fixed string compiles at build time, and a value that changes, such as `style="width: {w}px"` or a `style:` directive, maps at run time. Explicit attributes on the element take precedence, and declarations without a native equivalent produce a warning. See [Styling](styling.md). Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                                                                                  |
| `opacity`                     | `number`                                                                             | The opacity of the element, from 0 (transparent) to 1 (opaque). Defaults to 1. The opacity of the element and its children, from 0 to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `onclick`                     | `EventHandler<PointerEvent>`                                                         | Runs when the user taps the element, and gives you the tap's position in the element's coordinates in `offsetX` and `offsetY`. The click bubbles up to the elements around it, except an element with its own `onclick`, which runs only when its own tap wins under `gesture`. On a span inside a `p`, `event.currentTarget.getBoundingClientRect()` and `getClientRects()` give you the span's bounds in window coordinates, so you can place a popover or a highlight next to it. Runs when the user taps the link, before it navigates, which you can stop by calling `event.preventDefault()`. |
| `underline`                   | `boolean`                                                                            | Underlines the text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `strikethrough`               | `boolean`                                                                            | Draws a line through the text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `tracking`                    | `number`                                                                             | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `baselineoffset`              | `number`                                                                             | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `underlinestyle`              | `"solid" \| "dotted" \| "dashed"`                                                    | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `underlinecolor`              | `Color`                                                                              | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `monospaceddigit`             | `boolean`                                                                            | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `fill`                        | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `fill-opacity`                | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `fill-rule`                   | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `stroke`                      | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `stroke-opacity`              | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `stroke-width`                | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `stroke-linecap`              | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `stroke-linejoin`             | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `stroke-dasharray`            | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `stroke-dashoffset`           | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `font-size`                   | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `font-weight`                 | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `font-family`                 | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `text-anchor`                 | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `dominant-baseline`           | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `transform`                   | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `display`                     | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `visibility`                  | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `href`                        | `string`                                                                             | The URL that the link opens, or a route path such as `/items/1`, which the file router pushes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `data-sveltekit-replacestate` | `"" \| "off" \| true`                                                                | When the link navigates to a route, this replaces the current screen instead of pushing a new one, the same way SvelteKit does. Set it to `off` to push as usual.                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### `b`

Bold text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `blockquote`

A quotation, indented with a bar beside it.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `br`

A line break inside text.

This element has no attributes of its own.

This element doesn't take modifiers.

### `code`

Monospaced text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `del`

Struck-through text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `em`

Italic text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `h1`

A heading in the `title` text style.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `h2`

A heading in the `title2` text style.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `h3`

A heading in the `title3` text style.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `h4`

A heading in the `headline` text style.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `h5`

A heading in the `subheadline` text style.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `h6`

A heading in the `footnote` text style.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `hr`

A divider.

This element has no attributes of its own.

### `i`

Italic text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `img`

An image from the app bundle, the asset catalog, or a URL, drawn in its frame, or as an inline image when it sits inside text.

| Attribute       | Type                                     | Description                                                                                                                                                                                                                                      |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src`           | `string`                                 | The path of an image in the app bundle, such as `photos/beach.jpg`, an `asset:` URL of an image in the asset catalog, such as `asset:Logo`, or the URL of an image, such as `https://example.com/beach.jpg`.                                     |
| `alt`           | `string`                                 | The label that VoiceOver reads for the image. An empty `alt` marks the image as decorative.                                                                                                                                                      |
| `loading`       | `"eager" \| "lazy"`                      | When to load a remote image: `eager` loads it right away, and `lazy` waits until it's near the screen.                                                                                                                                           |
| `fit`           | `"fit" \| "fill" \| "stretch" \| "tile"` | Scales the image: `fit` keeps its proportions inside the frame, `fill` covers the frame, `stretch` fills it exactly, and `tile` repeats it. Defaults to `fit`.                                                                                   |
| `cache`         | `"default" \| "memory" \| "none"`        | How the image is cached. `default` uses the shared URL cache, which follows the server's caching headers. `memory` also keeps the decoded image in memory, so it shows right away when the same `src` appears again. `none` loads it every time. |
| `downsample`    | `number`                                 | Decodes the image so its longest side is at most this many points, at the screen's pixel density. Use it for large photos shown small, so a 6000 by 4000 pixel photo in a 120-point row takes the memory of a thumbnail.                         |
| `renderingmode` | `"original" \| "template"`               | `template` draws the image in the foreground color, and `original` draws it as it is.                                                                                                                                                            |
| `interpolation` | `"none" \| "low" \| "medium" \| "high"`  | How smoothly the image is scaled: `none`, `low`, `medium`, or `high`. Use `high` for logos and other raster art drawn much smaller than its pixel size.                                                                                          |
| `onload`        | `EventHandler<Event, ImageElement>`      | Runs once when the image has loaded and appears, and again only when `src` or another request attribute changes.                                                                                                                                 |
| `onerror`       | `EventHandler<ErrorEvent, ImageElement>` | Runs once when the image can't be loaded, with the error `message`, and runs again only when the request changes.                                                                                                                                |

### `ins`

Underlined text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `kbd`

Monospaced text, for keys.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `li`

An item of a `ul` or `ol`.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `mark`

Text with a yellow background.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `ol`

A numbered list.

| Attribute | Type     | Description                                  |
| --------- | -------- | -------------------------------------------- |
| `start`   | `number` | The number of the first item. Defaults to 1. |

### `p`

A paragraph.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `pre`

Preformatted text, monospaced and kept as written, which scrolls sideways.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `s`

Struck-through text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `small`

Smaller text, such as fine print.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `span`

Text with no style of its own.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `strong`

Bold text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `sub`

Subscript text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `sup`

Superscript text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `table`

A table of `tr` rows, or of `thead`, `tbody`, and `tfoot` sections. A `thead` has a divider below it.

This element has no attributes of its own.

### `tbody`

A section of a `table`.

This element has no attributes of its own.

This element doesn't take modifiers.

### `td`

A cell of a `tr`.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `tfoot`

A section of a `table`.

This element has no attributes of its own.

This element doesn't take modifiers.

### `th`

A header cell of a `tr`, in bold.

| Attribute         | Type                                                                      | Description                                                                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lines`           | `number`                                                                  | The maximum number of lines. Leave it out for no limit.                                                                                                                                                                                                                                  |
| `balanced`        | `boolean`                                                                 | Balances the lines of the text, so they come out an even width. The text-balance class sets this.                                                                                                                                                                                        |
| `alignment`       | `"leading" \| "center" \| "trailing"`                                     | The alignment of wrapped lines: `leading`, `center`, or `trailing`.                                                                                                                                                                                                                      |
| `underline`       | `boolean`                                                                 | Underlines the text.                                                                                                                                                                                                                                                                     |
| `strikethrough`   | `boolean`                                                                 | Draws a line through the text.                                                                                                                                                                                                                                                           |
| `markdown`        | `boolean \| string`                                                       | Renders the text as inline Markdown: bold, italic, strikethrough, code, and links. Set it with no value to use the element's own text as the source.                                                                                                                                     |
| `whitespace`      | `"normal" \| "pre-line" \| "pre"`                                         | How spaces and line breaks are handled: `normal` collapses them, `pre-line` keeps line breaks, and `pre` keeps every space.                                                                                                                                                              |
| `tracking`        | `number`                                                                  | Adjusts the tracking of the text, which is the space between letters, in points.                                                                                                                                                                                                         |
| `baselineoffset`  | `number`                                                                  | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it.                                                                                                                                                                |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"`                                         | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                                                                                                                                                                                        |
| `underlinecolor`  | `Color`                                                                   | The color of the underline. Applies when `underline` is set.                                                                                                                                                                                                                             |
| `monospaceddigit` | `boolean`                                                                 | Uses digits of equal width, so numbers that change don't shift the text around them.                                                                                                                                                                                                     |
| `linespacing`     | `number`                                                                  | The extra space between lines, in points.                                                                                                                                                                                                                                                |
| `truncation`      | `"head" \| "middle" \| "tail"`                                            | Where the text is cut off when it doesn't fit: `head`, `middle`, or `tail`.                                                                                                                                                                                                              |
| `minscale`        | `number`                                                                  | The smallest fraction of the font size that the text can shrink to before it's truncated, such as `0.5`.                                                                                                                                                                                 |
| `selectable`      | `boolean`                                                                 | Lets the user select and copy the text.                                                                                                                                                                                                                                                  |
| `textreveal`      | `number \| { progress: number; unit?: "character" \| "word" \| "line"; }` | Reveals the text up to a progress from 0 to 1, one character at a time. Pass { progress, unit } to reveal it by `character`, `word`, or `line` instead. Each piece fades in as the progress passes it, and a change animates with `withAnimation`. VoiceOver still reads the whole text. |

### `thead`

The header section of a `table`.

This element has no attributes of its own.

This element doesn't take modifiers.

### `tr`

A row of a `table`.

This element has no attributes of its own.

This element doesn't take modifiers.

### `u`

Underlined text.

| Attribute         | Type                              | Description                                                                                                               |
| ----------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `underline`       | `boolean`                         | Underlines the text.                                                                                                      |
| `strikethrough`   | `boolean`                         | Draws a line through the text.                                                                                            |
| `tracking`        | `number`                          | Adjusts the tracking of the text, which is the space between letters, in points.                                          |
| `baselineoffset`  | `number`                          | Moves the text up or down from the baseline, in points. A positive value raises the text, and a negative value lowers it. |
| `underlinestyle`  | `"solid" \| "dotted" \| "dashed"` | The line style of the underline: `solid`, `dotted`, or `dashed`. Applies when `underline` is set.                         |
| `underlinecolor`  | `Color`                           | The color of the underline. Applies when `underline` is set.                                                              |
| `monospaceddigit` | `boolean`                         | Uses digits of equal width, so numbers that change don't shift the text around them.                                      |

### `ul`

A bulleted list.

This element has no attributes of its own.

### `svg`

A vector graphic, drawn natively. Without `width` or `height`, it fills the width it's offered at the aspect ratio of its `viewBox`.

| Attribute             | Type                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `style`               | `string`                                                                             | CSS declarations, such as `padding: 8px; background-color: #eee`, that set this element's attributes. A fixed string compiles at build time, and a value that changes, such as `style="width: {w}px"` or a `style:` directive, maps at run time. Explicit attributes on the element take precedence, and declarations without a native equivalent produce a warning. See [Styling](styling.md). Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`. |
| `aria-label`          | `string`                                                                             | The label that VoiceOver reads for the element, in place of its own label. The label that VoiceOver reads for the drawing. Defaults to the text of its `title`.                                                                                                                                                                                                                                                                                                                    |
| `aria-hidden`         | `AriaBoolean`                                                                        | Hides the element from assistive technologies when `true`. Hides the drawing from VoiceOver.                                                                                                                                                                                                                                                                                                                                                                                       |
| `fill`                | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `fill-opacity`        | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `fill-rule`           | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `stroke`              | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `stroke-opacity`      | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `stroke-width`        | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `stroke-linecap`      | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `stroke-linejoin`     | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `stroke-dasharray`    | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                                                                                                                                                                                                                                                                                                                                                                             |
| `stroke-dashoffset`   | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `font-size`           | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `font-weight`         | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                                                                                                                                                                                                                                                                                                                                                               |
| `font-family`         | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font.                                                                                                                                                                                                                                                                                                                                                |
| `text-anchor`         | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `dominant-baseline`   | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `viewBox`             | `string`                                                                             | The coordinates of the drawing, such as `0 0 24 24`, which scale to fit the frame.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `preserveAspectRatio` | `"none" \| "xMidYMid" \| "xMidYMid meet"`                                            | `none` stretches the drawing to the frame. Otherwise it keeps its aspect ratio, centered.                                                                                                                                                                                                                                                                                                                                                                                          |
| `width`               | `SVGLength \| `${number}%``                                                          | The width of the frame. In a nested `svg`, the width of its area in the outer drawing's coordinates, which defaults to 100%.                                                                                                                                                                                                                                                                                                                                                       |
| `height`              | `SVGLength \| `${number}%``                                                          | The height of the frame. In a nested `svg`, the height of its area in the outer drawing's coordinates, which defaults to 100%.                                                                                                                                                                                                                                                                                                                                                     |
| `x`                   | `SVGLength \| `${number}%``                                                          | Where a `svg` nested in another `svg` starts, from the left of the outer drawing's coordinates, as a number or a percentage. The outermost `svg` ignores it.                                                                                                                                                                                                                                                                                                                       |
| `y`                   | `SVGLength \| `${number}%``                                                          | Where a `svg` nested in another `svg` starts, from the top of the outer drawing's coordinates, as a number or a percentage. The outermost `svg` ignores it.                                                                                                                                                                                                                                                                                                                        |
| `overflow`            | `"hidden" \| "visible"`                                                              | `visible` lets a nested `svg` draw outside its `x`, `y`, `width`, and `height`. By default it clips to them, as in a browser.                                                                                                                                                                                                                                                                                                                                                      |

### `g`

A group, which passes its presentation attributes down to its children.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |

This element doesn't take modifiers.

### `path`

A path from SVG path data.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `d`                 | `string`                                                                             | The path data. Every path command is supported, including arcs.                                                                     |

This element doesn't take modifiers.

### `rect`

A rectangle, with rounded corners when `rx` or `ry` is set.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `x`                 | `SVGNumber`                                                                          | The x coordinate.                                                                                                                   |
| `y`                 | `SVGNumber`                                                                          | The y coordinate.                                                                                                                   |
| `width`             | `SVGNumber`                                                                          | The width.                                                                                                                          |
| `height`            | `SVGNumber`                                                                          | The height.                                                                                                                         |
| `rx`                | `SVGNumber`                                                                          | The horizontal corner radius. Defaults to `ry`.                                                                                     |
| `ry`                | `SVGNumber`                                                                          | The vertical corner radius. Defaults to `rx`.                                                                                       |

This element doesn't take modifiers.

### `circle`

A circle around `cx` and `cy`.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `cx`                | `SVGNumber`                                                                          | The x coordinate of the center.                                                                                                     |
| `cy`                | `SVGNumber`                                                                          | The y coordinate of the center.                                                                                                     |
| `r`                 | `SVGNumber`                                                                          | The radius.                                                                                                                         |

This element doesn't take modifiers.

### `ellipse`

An ellipse around `cx` and `cy`.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `cx`                | `SVGNumber`                                                                          | The x coordinate of the center.                                                                                                     |
| `cy`                | `SVGNumber`                                                                          | The y coordinate of the center.                                                                                                     |
| `rx`                | `SVGNumber`                                                                          | The horizontal radius.                                                                                                              |
| `ry`                | `SVGNumber`                                                                          | The vertical radius.                                                                                                                |

This element doesn't take modifiers.

### `line`

A line from `x1`, `y1` to `x2`, `y2`.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `x1`                | `SVGNumber`                                                                          | The x coordinate of the start.                                                                                                      |
| `y1`                | `SVGNumber`                                                                          | The y coordinate of the start.                                                                                                      |
| `x2`                | `SVGNumber`                                                                          | The x coordinate of the end.                                                                                                        |
| `y2`                | `SVGNumber`                                                                          | The y coordinate of the end.                                                                                                        |

This element doesn't take modifiers.

### `polyline`

Connected lines through `points`, such as `0,0 10,5 20,0`.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `points`            | `string`                                                                             |                                                                                                                                     |

This element doesn't take modifiers.

### `polygon`

A closed shape through `points`.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `points`            | `string`                                                                             |                                                                                                                                     |

This element doesn't take modifiers.

### `text`

Text at `x` and `y`, moved by `dx` and `dy`.

| Attribute           | Type                                                                                 | Description                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `fill`              | `SVGPaint`                                                                           | The paint inside a shape. Defaults to black.                                                                                        |
| `fill-opacity`      | `SVGNumber`                                                                          | The opacity of the fill, from 0 to 1.                                                                                               |
| `fill-rule`         | `"nonzero" \| "evenodd"`                                                             | How a path that crosses itself is filled: `nonzero` or `evenodd`.                                                                   |
| `stroke`            | `SVGPaint`                                                                           | The paint along a shape's outline. Defaults to none.                                                                                |
| `stroke-opacity`    | `SVGNumber`                                                                          | The opacity of the stroke, from 0 to 1.                                                                                             |
| `stroke-width`      | `SVGNumber`                                                                          | The width of the stroke. Defaults to 1.                                                                                             |
| `stroke-linecap`    | `"butt" \| "round" \| "square"`                                                      | The shape of the stroke's ends: `butt`, `round`, or `square`.                                                                       |
| `stroke-linejoin`   | `"miter" \| "round" \| "bevel"`                                                      | The shape of the stroke's corners: `miter`, `round`, or `bevel`.                                                                    |
| `stroke-dasharray`  | `number \| string`                                                                   | The lengths of the stroke's dashes and gaps, such as `4 2`, or `none`.                                                              |
| `stroke-dashoffset` | `SVGNumber`                                                                          | How far into the dash pattern the stroke starts.                                                                                    |
| `font-size`         | `SVGLength`                                                                          | The size of `text`, in points or `em`. Defaults to 16.                                                                              |
| `font-weight`       | `SVGNumber \| "normal" \| "bold" \| "lighter" \| "bolder"`                           | The weight of `text`: `normal`, `bold`, or a number from 100 to 900.                                                                |
| `font-family`       | `string`                                                                             | The font family of `text`. A family whose name contains `mono` uses the monospaced system font, and any other uses the system font. |
| `text-anchor`       | `"start" \| "middle" \| "end"`                                                       | Where `text` sits relative to its `x`: `start`, `middle`, or `end`.                                                                 |
| `dominant-baseline` | `"auto" \| "alphabetic" \| "middle" \| "central" \| "hanging" \| "text-before-edge"` | Where `text` sits relative to its `y`.                                                                                              |
| `style`             | `string`                                                                             | Presentation attributes as CSS declarations, such as `fill: red; stroke-width: 2`.                                                  |
| `opacity`           | `SVGNumber`                                                                          | The opacity of the element and its children, from 0 to 1.                                                                           |
| `transform`         | `string`                                                                             | An SVG transform list, such as `translate(10 20) rotate(45)`.                                                                       |
| `display`           | `"none" \| "inline"`                                                                 | `none` hides the element and its children.                                                                                          |
| `visibility`        | `"visible" \| "hidden"`                                                              | `hidden` hides the element and its children.                                                                                        |
| `x`                 | `number \| string`                                                                   | The x coordinate.                                                                                                                   |
| `y`                 | `number \| string`                                                                   | The y coordinate.                                                                                                                   |
| `dx`                | `SVGLength`                                                                          | Moves the text right, in points or `em`.                                                                                            |
| `dy`                | `SVGLength`                                                                          | Moves the text down, in points or `em`.                                                                                             |

This element doesn't take modifiers.

### `tspan`

Text inside a `text`, which draws in the style of its `text`.

This element has no attributes of its own.

This element doesn't take modifiers.

### `title`

The label that VoiceOver reads for the `svg` it's in.

This element has no attributes of its own.

This element doesn't take modifiers.

## Modifiers

Every element takes these attributes, except the few whose entries say they don't. They're grouped by what they do, and each group ends with an example.

### Typography

| Attribute       | Type                                                   | Description                                                                                                                                                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `font`          | `Font`                                                 | The text style, which follows Dynamic Type, such as `headline` or `caption`. Applies to all the text inside the element.                                                                                                                                                                                                                                         |
| `fontname`      | `string`                                               | The PostScript name of a font to use instead of a system font, such as `Georgia-Bold`. With `size`, the font has that fixed size. With `font`, the size scales with Dynamic Type relative to that text style. _iOS-specific._                                                                                                                                    |
| `fontfallbacks` | `Array<string>`                                        | PostScript names of fonts to try, in order, for characters that `fontname` doesn't have, such as an Arabic font for Arabic text. Each fallback is used when the font before it lacks the character. _iOS-specific._                                                                                                                                              |
| `size`          | `number`                                               | A font size in points. Without `fontname`, it's a fixed size, like `.system(size:)`, and it doesn't follow Dynamic Type. When an element has both, it replaces `font`, and development builds warn. With `fontname` and `font`, it's the base size that scales with Dynamic Type relative to that text style.                                                    |
| `design`        | `"default" \| "rounded" \| "serif" \| "monospaced"`    | The font design: `default`, `rounded`, `serif`, or `monospaced`.                                                                                                                                                                                                                                                                                                 |
| `weight`        | `Weight`                                               | The font weight, from `ultraLight` through `black`.                                                                                                                                                                                                                                                                                                              |
| `italic`        | `boolean`                                              | Draws the text in italics.                                                                                                                                                                                                                                                                                                                                       |
| `textcase`      | `"uppercase" \| "lowercase" \| "capitalize" \| "none"` | Changes the case of the text in the element and its children: `uppercase`, `lowercase`, `capitalize` (the first letter of each word), or `none` to turn off a case set by an enclosing element. It changes how the text is drawn; the text itself stays the same. `capitalize` applies to `p`, `h1` to `h6`, and `span` elements, including those inside labels. |
| `imagescale`    | `"small" \| "medium" \| "large"`                       | Sizes the SF Symbols in the element and its children relative to the font: `small`, `medium` (the default), or `large`. Label and button icons take it too.                                                                                                                                                                                                      |

```svelte
<vstack alignment="leading" spacing={8} padding>
  <p font="largeTitle">Large title</p>
  <p font="headline" weight="black">Black headline</p>
  <p size={28} design="rounded">Rounded at 28 points</p>
  <p font="callout" design="monospaced">let monospaced = true</p>
  <p design="serif" weight="light">Light serif</p>
  <p fontname="Georgia-Bold" size={24}>Georgia Bold at 24 points</p>
  <p fontname="Georgia" font="body" italic>
    Georgia italic, scaled with Dynamic Type
  </p>
  <p fontname="Georgia" size={24} weight="bold">Georgia family, weight bold</p>
  <p fontname="Georgia" size={20} fontfallbacks={["GeezaPro"]}>
    Georgia with a fallback: مرحبا
  </p>
  <p font="caption" weight="semibold" color="secondary" textcase="uppercase">
    Section label in capitals
  </p>
  <p textcase="capitalize">every word starts with a capital</p>
  <vstack alignment="leading" spacing={4} textcase="lowercase">
    <p>LOWERCASE FROM THE STACK</p>
    <p textcase="none">Except This One</p>
  </vstack>
  <hstack spacing={16}>
    <sn-label title="Small" icon="sf:star.fill" imagescale="small" />
    <sn-label title="Medium" icon="sf:star.fill" />
    <sn-label title="Large" icon="sf:star.fill" imagescale="large" />
  </hstack>
</vstack>
```

### Color and style

| Attribute          | Type                                                                             | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color`            | `ShapeStyle`                                                                     | The foreground style of the content, such as a named color, a CSS color, or a gradient.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `tint`             | `Color`                                                                          | The tint of the controls inside the element. Takes a color only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `background`       | `ShapeStyle`                                                                     | The background style, such as a color, a material, or a gradient, drawn behind the element.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `opacity`          | `number`                                                                         | The opacity of the element, from 0 (transparent) to 1 (opaque). Defaults to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `brightness`       | `number`                                                                         | Adds brightness to the element, from -1 (darker) to 1 (brighter). Defaults to 0, which leaves the element unchanged.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `colormultiply`    | `Color`                                                                          | Multiplies the colors of the element by this color, which darkens or tints the element. Takes a color only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `grayscale`        | `number \| boolean`                                                              | Removes color from the element, from 0 (unchanged, the default) to 1 (fully gray). `true` means 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `saturation`       | `number`                                                                         | Scales how vivid the element's colors are. 0 removes all color, 1 (the default) leaves them unchanged, and values above 1 make them more vivid.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `contrast`         | `number`                                                                         | Scales the difference between the element's light and dark colors. 0 turns every color into the same gray, 1 (the default) leaves them unchanged, and values above 1 raise the contrast.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `huerotation`      | `number`                                                                         | Shifts every color of the element around the color wheel by this many degrees, so 120 turns red into green. Defaults to 0.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `colorinvert`      | `boolean`                                                                        | Inverts every color of the element, so white becomes black and red becomes cyan.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `luminancetoalpha` | `boolean`                                                                        | Turns the element into a black mask whose opacity follows the brightness of each color: white becomes opaque black, and black becomes transparent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `blendmode`        | `BlendMode`                                                                      | How the element's colors blend with the views behind it, such as `multiply` or `screen`. Defaults to `normal`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `compositinggroup` | `boolean`                                                                        | Draws the element and its children as one layer before blending, so `opacity` and `blendmode` apply to the group as a whole.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `drawinggroup`     | `boolean`                                                                        | Draws the element's content into one offscreen image with Metal before showing it, like SwiftUI's `drawingGroup`. This speeds up complex drawing, such as hundreds of shapes, but cuts off anything drawn outside the element's frame, such as an offset child. The element's own background, shadows, and transforms are drawn outside the image, so they aren't cut off.                                                                                                                                                                                                                                                        |
| `lighten`          | `number`                                                                         | Brightens the element by multiplying its colors by one plus this amount, like CSS's `brightness()` filter, so 0.125 adds an eighth of each color again and leaves the alpha alone. Unlike `brightness`, which adds the same amount to every color, dark colors change less than light ones. The content is drawn once.                                                                                                                                                                                                                                                                                                            |
| `boxshadow`        | `false \| BoxShadowLayer \| Array<BoxShadowLayer>`                               | Draws CSS box shadows: one layer, or a list of layers with the first on top. The element's shape casts each layer: its `clipshape`, or a rectangle with the corners that `radius` sets. A layer is drawn outside the shape, or inside it with `inset: true`, above the background and below the content. `blur` is a CSS blur radius, which is twice the standard deviation of the blur, and `spread` grows the shape, or shrinks it when it's negative. A layer without a `color` uses the foreground color, as in CSS. `false` draws no box shadow. Unlike `shadow`, a box shadow follows the element's shape, not its content. |
| `border`           | `Color \| { color?: ShapeStyle; width?: number; }`                               | Draws a border in a color, or as `{ color, width }`, where `width` is in points and defaults to 1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ring`             | `{ width: number; color?: ShapeStyle; }`                                         | Draws a ring around the element, outside its bounds, in `color` (the current color by default) with the given `width` in points. The ring takes no space in the layout, as a CSS ring doesn't. The ring-* classes set this.                                                                                                                                                                                                                                                                                                                                                                                                       |
| `shadow`           | `false \| number \| { color?: Color; radius?: number; x?: number; y?: number; }` | Draws a shadow. A number sets the blur radius, and an object sets the `color`, `radius`, `x`, and `y` of the shadow in points. `false` draws no shadow, which removes the shadow that a button's label has.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `blur`             | `number`                                                                         | Blurs the element by this radius in points.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `radius`           | `number`                                                                         | Rounds the corners of the element to this radius in points.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `cornerstyle`      | `"continuous" \| "circular"`                                                     | The style of the corners that `radius` rounds, and of the corners of `roundedrectangle`, `unevenroundedrectangle`, and `capsule`: `"continuous"` (the default, Apple's smooth squircle curve) or `"circular"` (quarter-circle arcs).                                                                                                                                                                                                                                                                                                                                                                                              |
| `controlsize`      | `"mini" \| "small" \| "regular" \| "large" \| "extraLarge"`                      | The size of the controls inside the element: `mini`, `small`, `regular`, `large`, or `extraLarge`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

```svelte
<div class="overflow-y-auto">
  <vstack spacing={16} padding>
    <p
      font="title"
      weight="bold"
      color={{ linear: ["pink", "purple"], start: "leading", end: "trailing" }}
    >
      Gradient text
    </p>
    <p
      padding
      background="yellow"
      radius={8}
      border={{ color: "orange", width: 2 }}
    >
      Bordered
    </p>
    <p
      padding
      background="systemBackground"
      radius={12}
      shadow={{ color: "#00000033", radius: 8, y: 4 }}
    >
      Shadow
    </p>
    <hstack spacing={16}>
      <p padding background="yellow" radius={16} cornerstyle="continuous">
        Continuous
      </p>
      <p padding background="yellow" radius={16} cornerstyle="circular">
        Circular
      </p>
    </hstack>
    <hstack spacing={16}>
      <p opacity={0.4}>Faded</p>
      <p blur={2}>Blurred</p>
    </hstack>
    <hstack spacing={8} font="subheadline">
      <p padding={8} background="orange" radius={8} brightness={0.3}>
        Brighter
      </p>
      <p padding={8} background="orange" radius={8} lighten={0.125}>
        Lightened
      </p>
      <p padding={8} background="orange" radius={8} colormultiply="blue">
        Tinted
      </p>
      <p
        padding={8}
        background="white"
        radius={8}
        blendmode="multiply"
        color="red"
      >
        Multiplied
      </p>
    </hstack>
    <hstack spacing={12} alignment="top">
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
        />
        <p font="caption2">Original</p>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          grayscale
        />
        <p font="caption2">Grayscale</p>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          saturation={1.8}
        />
        <p font="caption2">Saturated</p>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          contrast={0.5}
        />
        <p font="caption2">Low contrast</p>
      </vstack>
    </hstack>
    <hstack spacing={12} alignment="top">
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          huerotation={120}
        />
        <p font="caption2">Hue +120°</p>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          colorinvert
        />
        <p font="caption2">Inverted</p>
      </vstack>
      <vstack spacing={4}>
        <rectangle
          width={56}
          height={56}
          radius={12}
          fill={{
            linear: ["orange", "pink", "purple"],
            start: "topLeading",
            end: "bottomTrailing",
          }}
          luminancetoalpha
        />
        <p font="caption2">Luminance</p>
      </vstack>
    </hstack>
    <hstack
      spacing={16}
      padding
      background="secondarySystemBackground"
      radius={12}
      hovered={{ lighten: 0.125 }}
    >
      <p>Lightened on hover</p>
      <rectangle
        fill="clear"
        radius={12}
        boxshadow={{
          inset: true,
          y: 2,
          blur: 6,
          color: "light-dark(#00000026, #00000080)",
        }}
      />
    </hstack>
    <p
      padding
      background="white"
      radius={12}
      boxshadow={[
        { y: 4, blur: 6, spread: -1, color: "#0000001a" },
        { y: 2, blur: 4, spread: -2, color: "#0000001a" },
      ]}
    >
      Two-layer box shadow
    </p>
    <p ring={{ width: 2, color: "orange" }} radius={8} padding={8}>Ringed</p>
    <zstack drawinggroup width={160} height={60}>
      {#each Array.from({ length: 24 }, (_, index) => index) as index (index)}
        <circleshape
          fill="purple"
          opacity={0.15}
          width={30}
          height={30}
          offset={{ x: index * 5 - 58, y: Math.sin(index / 3) * 14 }}
        />
      {/each}
    </zstack>
    <hstack spacing={12}>
      <zstack
        drawinggroup
        width={50}
        height={50}
        alignment="leading"
        background="green"
        testid="clipped-group"
      >
        <rectangle width={40} height={40} fill="red" offset={{ x: 30, y: 0 }} />
      </zstack>
      <p font="footnote" color="secondary">
        A drawing group cuts off what's outside its frame
      </p>
    </hstack>
    <hstack compositinggroup opacity={0.5}>
      <span color="red">Grouped</span> <span color="blue">spans</span>
    </hstack>
    <button variant="prominent" tint="green" controlsize="large">
      Large green button
    </button>
  </vstack>
</div>
```

### Frame and layout

| Attribute                | Type                                                                                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `padding`                | `Insets`                                                                                                                                             | Pads the element. A number pads every edge by that many points, an object such as `{ horizontal: 20, top: 4 }` pads each edge separately, and a bare `padding` adds 16 points. A negative value works as it does in SwiftUI: the element's frame shrinks by that much, and content that fills the space it's offered, such as a shape, draws that far past the frame. Use it for shadows and backgrounds that spread beyond their element. |
| `width`                  | `number`                                                                                                                                             | A fixed width in points.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `height`                 | `number`                                                                                                                                             | A fixed height in points.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `linebox`                | `number`                                                                                                                                             | The height in points of one line of text, as CSS `line-height` sets it on the web. Text that fits on one line gets exactly this height, centered in it, and text that wraps gets its own height, or this one if that's taller. Within a point of its ideal width, the text keeps its ideal width, so that pixel rounding at fractional font sizes doesn't push its last letter onto a second line.                                         |
| `minwidth`               | `Length`                                                                                                                                             | The minimum width in points, or `infinity` to fill the available width.                                                                                                                                                                                                                                                                                                                                                                    |
| `idealwidth`             | `Length`                                                                                                                                             | The ideal width in points, or `infinity`, used as the preferred size in a flexible frame.                                                                                                                                                                                                                                                                                                                                                  |
| `maxwidth`               | `Length`                                                                                                                                             | The maximum width in points, or `infinity` to grow to fill the available width.                                                                                                                                                                                                                                                                                                                                                            |
| `minheight`              | `Length`                                                                                                                                             | The minimum height in points, or `infinity` to fill the available height.                                                                                                                                                                                                                                                                                                                                                                  |
| `idealheight`            | `Length`                                                                                                                                             | The ideal height in points, or `infinity`, used as the preferred size in a flexible frame.                                                                                                                                                                                                                                                                                                                                                 |
| `maxheight`              | `Length`                                                                                                                                             | The maximum height in points, or `infinity` to grow to fill the available height.                                                                                                                                                                                                                                                                                                                                                          |
| `fixedsize`              | `boolean \| "horizontal" \| "vertical"`                                                                                                              | Keeps the element at its ideal size instead of letting its parent shrink it: `true` for both axes, or `horizontal` or `vertical`.                                                                                                                                                                                                                                                                                                          |
| `layoutpriority`         | `number`                                                                                                                                             | The priority the element has when its parent doesn't have room for every child. Higher values keep their size first.                                                                                                                                                                                                                                                                                                                       |
| `grow`                   | `boolean`                                                                                                                                            | Grows the element along its parent stack's direction to fill the space left over, like CSS `flex-grow`. It grows wider in an `hstack` and taller in a `vstack`, and does nothing elsewhere. Tailwind's `flex-1` and `grow` set it.                                                                                                                                                                                                         |
| `shrink`                 | `boolean`                                                                                                                                            | Set to `false` to keep the element at its ideal size along its parent stack's direction, like CSS `flex-shrink: 0`. Tailwind's `shrink-0` sets it.                                                                                                                                                                                                                                                                                         |
| `alignmentguide`         | `AlignmentGuide \| Array<AlignmentGuide>`                                                                                                            | Sets where an alignment falls on this element, like SwiftUI's `alignmentGuide`. The stack around it lines its children up on that point. Pass an array to set up to four guides on each axis.                                                                                                                                                                                                                                              |
| `framealignment`         | `LayerAlignment`                                                                                                                                     | Where the content sits inside a flexible frame, such as `center` or `topLeading`.                                                                                                                                                                                                                                                                                                                                                          |
| `aspectratio`            | `number`                                                                                                                                             | The ratio of width to height that the element keeps.                                                                                                                                                                                                                                                                                                                                                                                       |
| `containerrelativeframe` | `true \| ContainerAxes \| { axes?: ContainerAxes; count?: number; span?: number; spacing?: number; fraction?: number; alignment?: LayerAlignment; }` | Sizes the element relative to the nearest container around it, such as a scroll view or the window, like SwiftUI's `containerRelativeFrame`. `true` matches the container's width, and `vertical` or `both` selects the other axes. An object splits the container into columns or scales it by a fraction, such as `{ fraction: 0.8 }` for 80% of the width. The size includes the element's padding and border.                          |
| `ignoressafearea`        | `SafeAreaIgnoring`                                                                                                                                   | Lets the element extend under the safe area: `true` for every edge, `keyboard` or `container` for only that region, an edge, an array of edges, or `{ regions, edges }`.                                                                                                                                                                                                                                                                   |
| `safeareapadding`        | `Insets`                                                                                                                                             | Like SwiftUI's `safeAreaPadding`, it adds space to the safe area that the element's content sees and takes the same values as `padding`. The content of a scrolling `div` still scrolls into the extra space, so `{ horizontal: 20 }` on a `div` that scrolls horizontally starts the first item 20 points in and lets items scroll to the edge.                                                                                           |
| `contentmargins`         | `Insets`                                                                                                                                             | Insets the content of a scrolling `div` or an `sn-list`, or of the scrolling elements and lists inside the element, like SwiftUI's `contentMargins`. It takes the same values as `padding` and sets only the edges you give, so `{ top: 24 }` keeps a list's default side margins. The scroll indicators stay at the edges.                                                                                                                |
| `zindex`                 | `number`                                                                                                                                             | The stacking order of the element among its siblings. Higher values draw in front.                                                                                                                                                                                                                                                                                                                                                         |
| `hidden`                 | `boolean`                                                                                                                                            | Hides the element but keeps its space in the layout.                                                                                                                                                                                                                                                                                                                                                                                       |
| `removed`                | `boolean`                                                                                                                                            | Takes the element out of the layout, as CSS `display: none` does.                                                                                                                                                                                                                                                                                                                                                                          |

```svelte
<script lang="ts">
  const pages = ["orange", "pink", "purple"] as const;
  let hidden = $state(false);
  let removed = $state(false);
</script>

<zstack>
  <rectangle fill="secondarySystemBackground" ignoressafearea />
  <div class="overflow-y-auto">
    <vstack spacing={12} padding={{ horizontal: 20, vertical: 12 }}>
      <vstack alignment="--value" spacing={4}>
        <hstack spacing={12}>
          <p color="secondary">Name</p>
          <p
            testid="guide-name"
            alignmentguide={{ id: "--value", at: "leading" }}
          >
            Ada Lovelace
          </p>
        </hstack>
        <hstack spacing={12}>
          <p color="secondary">Occupation</p>
          <p
            testid="guide-job"
            alignmentguide={{ id: "--value", at: "leading" }}
          >
            Mathematician
          </p>
        </hstack>
      </vstack>
      <p width={200} height={44} background="mint">200 by 44 points</p>
      <p linebox={32} background="yellow">One line, 32 points tall</p>
      <p fixedsize layoutpriority={1} background="green">
        Keeps its ideal size
      </p>
      <hstack spacing={8}>
        <p shrink={false} background="orange">Never wraps</p>
        <p grow background="brown">Takes the rest of the row</p>
      </hstack>
      <p
        maxwidth="infinity"
        framealignment="leading"
        padding={8}
        background="teal"
      >
        Fills the width
      </p>
      <p
        minwidth={80}
        idealwidth={160}
        maxwidth={240}
        minheight={32}
        idealheight={44}
        maxheight={60}
        background="cyan"
      >
        Flexible frame
      </p>
      <roundedrectangle fill="indigo" aspectratio={16 / 9} maxwidth={200} />
      <div
        class="overflow-x-auto"
        snap="view"
        indicators={false}
        safeareapadding={{ horizontal: 16 }}
        contentmargins={{ vertical: 8 }}
      >
        <hstack spacing={12}>
          {#each pages as color (color)}
            <roundedrectangle
              fill={color}
              height={80}
              cornerradius={16}
              containerrelativeframe={{ fraction: 0.8 }}
            />
          {/each}
        </hstack>
      </div>
      <zstack>
        <circleshape
          fill="red"
          width={60}
          height={60}
          offset={{ x: -15 }}
          zindex={1}
        />
        <circleshape fill="blue" width={60} height={60} offset={{ x: 15 }} />
      </zstack>
      <hstack>
        <label
          ><input
            type="checkbox"
            checked={hidden}
            onchange={(event) => (hidden = event.currentTarget.checked)}
          />
          Hide the badge
        </label>
        <p
          {hidden}
          color="white"
          background="red"
          padding={{ horizontal: 8, vertical: 2 }}
          clipshape="capsule"
        >
          Badge
        </p>
      </hstack>
      <hstack>
        <label
          ><input
            type="checkbox"
            checked={removed}
            onchange={(event) => (removed = event.currentTarget.checked)}
          />
          Remove the badge
        </label>
        <p
          {removed}
          color="white"
          background="blue"
          padding={{ horizontal: 8, vertical: 2 }}
          clipshape="capsule"
        >
          Badge
        </p>
      </hstack>
    </vstack>
  </div>
</zstack>
```

### Transforms and shapes

| Attribute          | Type                                                                                                                                                                                                                                 | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `offset`           | `Point`                                                                                                                                                                                                                              | Moves the element by `{ x, y }` points without changing the layout around it.                                                                                                                                                                                                                                                                                                                                                                                      |
| `position`         | `Point`                                                                                                                                                                                                                              | Places the element's center at `{ x, y }` points in its parent's coordinate space.                                                                                                                                                                                                                                                                                                                                                                                 |
| `rotation`         | `number`                                                                                                                                                                                                                             | Rotates the element by a number of degrees around `rotationanchor`.                                                                                                                                                                                                                                                                                                                                                                                                |
| `rotationanchor`   | `UnitPointName`                                                                                                                                                                                                                      | The point the element rotates around, as a unit point such as `center` or `topLeading`. Defaults to `center`.                                                                                                                                                                                                                                                                                                                                                      |
| `scale`            | `number \| Point`                                                                                                                                                                                                                    | Scales the element by a number, or by `{ x, y }` for each axis, around `scaleanchor`.                                                                                                                                                                                                                                                                                                                                                                              |
| `scaleanchor`      | `UnitPointName`                                                                                                                                                                                                                      | The point the element scales around, as a unit point such as `center`. Defaults to `center`.                                                                                                                                                                                                                                                                                                                                                                       |
| `scrolltransition` | `{ opacity?: ScrollRange; scale?: ScrollRange; blur?: ScrollRange; rotation?: ScrollRange; x?: ScrollRange; y?: ScrollRange; brightness?: ScrollRange; axis?: "horizontal" \| "vertical"; animated?: boolean; threshold?: number; }` | Changes the element as it scrolls into and out of view, like SwiftUI's `scrollTransition`. Swift computes each frame, so no JavaScript runs while the user scrolls. Each effect takes `[edge, identity]`: its value when the element sits at the edge of the scroll view, and its value when the element is in view, such as `opacity: [0, 1]`. Pass `[top, identity, bottom]` for different values at the top or leading edge and at the bottom or trailing edge. |
| `parallax`         | `{ axis?: "horizontal" \| "vertical"; factor: number; }`                                                                                                                                                                             | Moves the element against the scroll by a fraction of the distance it has scrolled from the top or leading edge of its scroll view, like a `visualEffect` offset in SwiftUI. With `factor: 0.2`, the element lags 20% behind the scroll. A negative factor moves it ahead. Swift computes each frame, so no JavaScript runs while the user scrolls.                                                                                                                |
| `clipshape`        | `ClipShape`                                                                                                                                                                                                                          | Clips the element to a shape: `rectangle`, `circle`, `capsule`, `ellipse`, a corner radius in points, an object with corner radii, or an SVG path as `{ d, viewBox }`.                                                                                                                                                                                                                                                                                             |
| `clipped`          | `boolean`                                                                                                                                                                                                                            | Clips the element's content to its frame, so a child that's scaled, offset, or larger than the element is cut off at the frame's edges. To clip to another shape, use `clipshape`.                                                                                                                                                                                                                                                                                 |
| `contentshape`     | `ClipShape`                                                                                                                                                                                                                          | The shape that responds to taps, using the same values as `clipshape`.                                                                                                                                                                                                                                                                                                                                                                                             |

```svelte
<script lang="ts">
  const cards = ["orange", "pink", "purple", "teal"] as const;
  let taps = $state(0);
</script>

<div class="overflow-y-auto">
  <vstack spacing={32} padding>
    <hstack spacing={32}>
      <roundedrectangle fill="orange" width={60} height={60} rotation={30} />
      <roundedrectangle
        fill="pink"
        width={60}
        height={60}
        rotation={-15}
        rotationanchor="bottomLeading"
      />
      <roundedrectangle
        fill="purple"
        width={60}
        height={60}
        scale={{ x: 1.2, y: 0.8 }}
        scaleanchor="bottom"
      />
    </hstack>
    <zstack
      width={200}
      height={80}
      background="quaternarySystemFill"
      radius={12}
    >
      <circleshape
        fill="teal"
        width={24}
        height={24}
        position={{ x: 40, y: 40 }}
      />
      <circleshape fill="teal" width={24} height={24} offset={{ x: 40 }} />
    </zstack>
    <img
      src="asset:Logo"
      fit="fill"
      width={80}
      height={80}
      clipshape="circle"
      alt="Svelte Native logo"
    />
    <hstack spacing={64} padding={{ vertical: 20 }}>
      <vstack spacing={32}>
        <zstack
          width={60}
          height={60}
          background="quaternarySystemFill"
          testid="unclipped-box"
          aria-label="Circle that overflows its box"
        >
          <circleshape fill="orange" width={50} height={50} scale={2} />
        </zstack>
        <p font="caption">Not clipped</p>
      </vstack>
      <vstack spacing={32}>
        <zstack
          width={60}
          height={60}
          background="quaternarySystemFill"
          clipped
          testid="clipped-box"
          aria-label="Circle clipped to its box"
        >
          <circleshape fill="orange" width={50} height={50} scale={2} />
        </zstack>
        <p font="caption">Clipped</p>
      </vstack>
    </hstack>
    <div
      class="overflow-x-auto"
      snap="view"
      indicators={false}
      safeareapadding={{ horizontal: 16 }}
    >
      <hstack spacing={12}>
        {#each cards as color (color)}
          <zstack
            width={160}
            height={100}
            background={color}
            radius={16}
            scrolltransition={{ opacity: [0.3, 1], scale: [0.85, 1] }}
          >
            <p
              font="headline"
              color="white"
              parallax={{ axis: "horizontal", factor: 0.3 }}
            >
              {color}
            </p>
          </zstack>
        {/each}
      </hstack>
    </div>
    <hstack padding contentshape="rectangle" onclick={() => taps++}>
      <p>Tap anywhere in this row</p>
      <spacer />
      <p>{taps}</p>
    </hstack>
  </vstack>
</div>
```

### Animation and transitions

| Attribute                 | Type                                                                | Description                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `animated`                | `boolean`                                                           | Animates the element's children as they're added, removed, or reordered, using the curve from `animation`.                                                                                                                                                                                                                                                                                                   |
| `animation`               | `AnimationOptions`                                                  | The animation curve for `animated` and `transition`: a curve name, or an object with `type`, `duration`, `delay`, `bounce`, `speed`, `repeat`, and `autoreverses`. `true` uses the default curve, and `false` turns the animation off.                                                                                                                                                                       |
| `disablesanimations`      | `boolean`                                                           | Turns off animations for the element and everything inside it, so its changes happen at once.                                                                                                                                                                                                                                                                                                                |
| `contenttransition`       | `"identity" \| "opacity" \| "interpolate" \| "numeric" \| "symbol"` | How text and symbols inside the element change, like SwiftUI's `contentTransition`. `numeric` rolls the digits of a counter up or down, `symbol` replaces an `sn-icon` with its replace effect, `interpolate` blends the glyphs, `opacity` crossfades, and `identity` switches at once. The element animates its own content changes with its `animation` curve, so you don't need `withAnimation`.          |
| `namespace`               | `boolean`                                                           | Starts a namespace for the `matchedid` elements inside this element. Elements with the same `matchedid` animate from one position to the other when one replaces the other.                                                                                                                                                                                                                                  |
| `matchedid`               | `string`                                                            | Matches this element with the element that has the same `matchedid` in the same namespace, so the two animate between their positions when one replaces the other.                                                                                                                                                                                                                                           |
| `matchedtransitionsource` | `string \| number`                                                  | This element becomes the source of a zoom transition, the way SwiftUI's `matchedTransitionSource` works. An `sn-screen`, or a sheet or full-screen `dialog` with `navigationtransition={{ zoom }}` set to the same ID, zooms out of this element when it appears and back into it when it goes away, and the zoom rounds its corners to match the element's `radius`. Give each source on screen its own ID. |
| `geometrygroup`           | `boolean`                                                           | Animates the element's position and size as one unit, like SwiftUI's `geometryGroup`, so its children are laid out inside its current animated frame. A child that appears while the element grows then moves with it, instead of jumping to where it ends up.                                                                                                                                               |
| `transition`              | `Transition`                                                        | The transition that plays when the element is added and removed: a part such as `scale`, or an array of parts that play together, such as `[{ move: "top" }, "opacity"]`.                                                                                                                                                                                                                                    |
| `in`                      | `Transition`                                                        | The transition that plays only when the element is added.                                                                                                                                                                                                                                                                                                                                                    |
| `out`                     | `Transition`                                                        | The transition that plays only when the element is removed.                                                                                                                                                                                                                                                                                                                                                  |
| `onintroend`              | `(event: CustomEvent<null>) => void`                                | Runs when the element's `transition` or `in` finishes playing after it's added. It runs right away when the transition doesn't animate.                                                                                                                                                                                                                                                                      |
| `onoutroend`              | `(event: CustomEvent<null>) => void`                                | Runs when the element's `transition` or `out` finishes playing after it's removed, so you can wait for it to leave the screen. It runs right away when the transition doesn't animate.                                                                                                                                                                                                                       |

```svelte
<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  const items = $state([1, 2, 3]);
  let saved = $state(false);
  let shifted = $state(false);
  let sprung = $state(false);
  let zoomed = $state(false);
  let count = $state(0);
  let liked = $state(false);
  let grown = $state(false);
  let growth = $state<string | null>(null);
  let noted = $state(false);
  let note = $state("The note is hidden.");
  let next = 4;
</script>

<vstack spacing={16} padding>
  <hstack spacing={8} animated animation="snappy">
    {#each items as item (item)}
      <p
        width={40}
        height={40}
        color="white"
        background="blue"
        radius={8}
        transition={["scale", "opacity"]}
      >
        {item}
      </p>
    {/each}
  </hstack>
  <hstack>
    <button variant="bordered" onclick={() => items.push(next++)}>Add</button>
    <button variant="bordered" onclick={() => items.shift()}>Remove</button>
  </hstack>
  <button
    variant="prominent"
    onclick={() => withAnimation(() => (saved = !saved), "bouncy")}
  >
    Save
  </button>
  <button
    variant="bordered"
    onclick={() =>
      withAnimation(() => (shifted = !shifted), {
        type: "timingCurve",
        curve: [0.4, 0, 0.2, 1],
        duration: 400,
      })}
  >
    Curved
  </button>
  <hstack spacing={16}>
    <p
      width={96}
      height={40}
      color="white"
      background="teal"
      radius={8}
      offset={{ x: shifted ? 120 : 0 }}
    >
      Curved
    </p>
    <p
      disablesanimations
      width={96}
      height={40}
      color="white"
      background="orange"
      radius={8}
      offset={{ x: shifted ? 120 : 0 }}
    >
      Instant
    </p>
  </hstack>
  <button
    variant="bordered"
    onclick={() =>
      withAnimation(() => (sprung = !sprung), { stiffness: 170, damping: 8 })}
  >
    Spring
  </button>
  <p
    width={96}
    height={40}
    color="white"
    background="pink"
    radius={8}
    offset={{ x: sprung ? 120 : 0 }}
  >
    Sprung
  </p>
  <vstack spacing={12} namespace>
    {#if shifted}
      <p
        matchedid="badge"
        font="title"
        color="white"
        background="purple"
        radius={16}
        padding={16}
      >
        Badge
      </p>
    {:else}
      <p
        matchedid="badge"
        font="caption"
        color="white"
        background="purple"
        radius={8}
        padding={4}
      >
        Badge
      </p>
    {/if}
  </vstack>
  <hstack spacing={16}>
    <button variant="bordered" onclick={() => count--}>−</button>
    <p
      testid="rolling-count"
      font="title"
      monospaceddigit
      contenttransition="numeric"
    >
      {count}
    </p>
    <button variant="bordered" onclick={() => count++}>+</button>
    <button onclick={() => (liked = !liked)}>
      <sn-icon
        name={liked ? "sf:heart.fill" : "sf:heart"}
        label={liked ? "Unlike" : "Like"}
        color="pink"
        font="title2"
        contenttransition="symbol"
      ></sn-icon>
    </button>
  </hstack>
  <button
    variant="bordered"
    onclick={() =>
      withAnimation(
        () => (grown = !grown),
        { type: "easeInOut", duration: 1200 },
        () =>
          (growth = grown
            ? "The cards finished growing."
            : "The cards finished shrinking."),
      )}>Grow the cards</button
  >
  {#if growth != null}
    <p testid="growth" font="footnote" color="secondary">{growth}</p>
  {/if}
  <hstack spacing={12} alignment="top">
    {#each [true, false] as grouped (grouped)}
      <zstack
        width={grown ? 170 : 110}
        height={grown ? 110 : 60}
        alignment="bottomTrailing"
        background="orange"
        radius={12}
        geometrygroup={grouped}
      >
        <p
          color="white"
          weight="semibold"
          maxwidth="infinity"
          maxheight="infinity"
          framealignment="topLeading"
          padding={10}
        >
          {grouped ? "Grouped" : "Not grouped"}
        </p>
        {#if grown}
          <p
            font="caption"
            weight="bold"
            color="orange"
            background="white"
            radius={6}
            padding={{ horizontal: 8, vertical: 4 }}
            offset={{ x: -8, y: -8 }}
            transition="scale"
          >
            New
          </p>
        {/if}
      </zstack>
    {/each}
  </hstack>
  <button variant="bordered" onclick={() => (noted = !noted)}>
    {noted ? "Hide the note" : "Show the note"}
  </button>
  <p testid="note-status" font="footnote" color="secondary">{note}</p>
  {#if noted}
    <p
      padding={12}
      background="yellow"
      radius={8}
      in={{ move: "leading" }}
      out="opacity"
      animation={{ type: "easeInOut", duration: 600 }}
      onintroend={() => (note = "The note finished sliding in.")}
      onoutroend={() => (note = "The note finished fading out.")}
    >
      This note slides in and fades out.
    </p>
  {/if}
  <button testid="zoom-card" onclick={() => (zoomed = true)}>
    <hstack
      spacing={12}
      padding={16}
      background="indigo"
      radius={16}
      matchedtransitionsource="trip"
    >
      <sn-icon name="sf:airplane" font="title2" color="white"></sn-icon>
      <p font="headline" color="white">Zoom into a sheet</p>
    </hstack>
  </button>
  <dialog bind:open={zoomed} navigationtransition={{ zoom: "trip" }}>
    <vstack spacing={12} padding>
      <sn-icon name="sf:airplane" font="largeTitle" color="indigo"></sn-icon>
      <p font="title">Zoomed in</p>
      <button variant="bordered" onclick={() => (zoomed = false)}>Close</button>
    </vstack>
  </dialog>
  {#if saved}
    <p
      in={{ move: "top" }}
      out="opacity"
      animation={{ type: "spring", bounce: 0.4 }}
    >
      Saved!
    </p>
  {/if}
</vstack>
```

### Gestures

| Attribute             | Type                                                  | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onclick`             | `EventHandler<PointerEvent>`                          | Runs when the user taps the element, and gives you the tap's position in the element's coordinates in `offsetX` and `offsetY`. The click bubbles up to the elements around it, except an element with its own `onclick`, which runs only when its own tap wins under `gesture`. On a span inside a `p`, `event.currentTarget.getBoundingClientRect()` and `getClientRects()` give you the span's bounds in window coordinates, so you can place a popover or a highlight next to it.                                                                                                                                                                                                                                   |
| `tapcount`            | `number`                                              | The number of taps that trigger `onclick`, which the event's `detail` reports, defaults to 1, with 2 meaning a double tap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `onlongpress`         | `(event: CustomEvent<null>) => void`                  | Runs when the user holds a finger down on the element for `longpressduration` milliseconds.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `longpressduration`   | `number`                                              | How long the user must hold a finger down, in milliseconds, before `onlongpress` runs. Defaults to 500.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `onpointerdown`       | `EventHandler<PointerEvent>`                          | Runs when the user starts dragging the element, once the finger has moved `dragdistance` points, and its `offsetX` and `offsetY` give the position where the touch started. An element with `onpointerdown` or `onpointerup` follows a drag, so its `onpointermove` also runs while the finger moves.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `onpointerup`         | `EventHandler<PointerEvent>`                          | Runs when the finger lifts at the end of a drag and gives the last position in `offsetX` and `offsetY`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `dragdistance`        | `number`                                              | The distance in points the finger must move before a drag starts and `onpointerdown` runs, which defaults to 10.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `onmagnify`           | `(event: CustomEvent<MagnifyValue>) => void`          | Runs during a pinch gesture, with the pinch's phase, magnification, and velocity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `onrotate`            | `(event: CustomEvent<RotateValue>) => void`           | Runs during a two-finger rotation, with the rotation's phase, angle, and velocity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `onpointerenter`      | `EventHandler<PointerEvent>`                          | Runs when the pointer moves onto the element from a trackpad or mouse on iPad or a Mac, with its position in the element's coordinates in `offsetX` and `offsetY` (it doesn't bubble, like the DOM's `pointerenter`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `onpointermove`       | `EventHandler<PointerEvent>`                          | Runs as the pointer moves over the element, including right after it arrives, and as the finger moves during a drag on an element with `onpointerdown` or `onpointerup`, with the position in the element's coordinates in `offsetX` and `offsetY`. It bubbles to the surrounding elements, except those that track the same pointer or drag themselves, which get their own events.                                                                                                                                                                                                                                                                                                                                   |
| `onpointerleave`      | `EventHandler<PointerEvent>`                          | Runs when the pointer leaves the element (it doesn't bubble, like the DOM's `pointerleave`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `hovereffect`         | `"automatic" \| "highlight" \| "lift" \| boolean`     | The system effect that plays while the pointer is over the element on iPad, or while the user looks at it on Apple Vision Pro: `highlight`, `lift`, or `automatic`. `false` turns off the effect that buttons and other controls show by default. It does nothing on a Mac.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `onscrollvisibility`  | `(event: CustomEvent<{ visible: boolean; }>) => void` | Runs when the element scrolls into or out of view in the scrolling `div` or `sn-list` around it, with `visible`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `visibilitythreshold` | `number`                                              | The share of the element that must be on screen to count as visible, from 0 to 1. Defaults to 0, which counts any part of the element.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `hittestable`         | `boolean`                                             | Whether the element responds to touches and the pointer. Set it to `false` to let touches pass through it to the views behind.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `pressed`             | `ButtonFeedback`                                      | The look of this element while it's pressed, or while an enclosing element that tracks presses is pressed. A `button` tracks presses, and so does any element with an `onclick`, `onlongpress`, or `onpointerdown` handler. Any modifier here overrides the same attribute on this element while the press lasts, such as `background`, `radius`, `border`, `shadow`, `colormultiply`, `scale`, `opacity`, `brightness`, or `color`. Set a value to `false` to remove it, such as `shadow: false`. `animation` sets how the change is animated, both when the press starts and when it ends. On a `button`, the same overrides apply to the label's direct children, and a child's own `pressed` value wins over them. |
| `hovered`             | `ButtonFeedback`                                      | The look of this element while the pointer is over it, or over an enclosing element that tracks presses. It takes the same values as `pressed`, and `pressed` wins while both apply.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

```svelte
<script lang="ts">
  let last = $state("Try a gesture");
  let drag = $state({ x: 0, y: 0 });
  let dragStart: { x: number; y: number } | null = null;
  let zoom = $state(1);
  let angle = $state(0);
  let hovered = $state("Move the pointer over the box");
  let shown = $state(0);
  let taps = $state(0);
  let widest = $state(0);
</script>

<div class="overflow-y-auto">
  <vstack spacing={20} padding>
    <p font="headline">{last}</p>
    <vstack
      testid="press-card"
      padding
      width={200}
      background="mint"
      radius={8}
      pressed={{ width: 280 }}
      onresize={({ detail: size }) =>
        (widest = Math.max(widest, Math.round(size.width)))}
      onclick={() => (taps += 1)}
    >
      <p>Press the card</p>
    </vstack>
    <p testid="press-result" font="caption" color="secondary">
      Taps: {taps}, widest: {widest}
    </p>
    <zstack>
      <p
        padding
        background="yellow"
        radius={8}
        onclick={() => (last = "Under the cover")}
      >
        Tap under the cover
      </p>
      <rectangle
        fill="red"
        width={180}
        height={44}
        radius={8}
        opacity={0.3}
        hittestable={false}
        onclick={() => (last = "Cover")}
      />
    </zstack>
    <p
      padding
      width={240}
      background="quaternarySystemFill"
      radius={8}
      onpointerenter={() => (hovered = "Entered the box")}
      onpointermove={(event) =>
        (hovered = `At ${Math.round(event.offsetX)}, ${Math.round(event.offsetY)}`)}
      onpointerleave={() => (hovered = "Left the box")}
    >
      {hovered}
    </p>
    <hstack spacing={12}>
      <p
        padding
        background="yellow"
        radius={8}
        tapcount={2}
        onclick={() => (last = "Double tap")}
      >
        Double-tap me
      </p>
      <p
        padding
        background="orange"
        radius={8}
        longpressduration={1000}
        onlongpress={() => (last = "Long press")}
      >
        Hold me
      </p>
    </hstack>
    <zstack
      width={240}
      height={120}
      background="quaternarySystemFill"
      radius={16}
      dragdistance={0}
      onpointerdown={(event) =>
        (dragStart = { x: event.offsetX, y: event.offsetY })}
      onpointermove={(event) => {
        if (dragStart != null)
          drag = {
            x: event.offsetX - dragStart.x,
            y: event.offsetY - dragStart.y,
          };
      }}
      onpointerup={() => {
        dragStart = null;
        drag = { x: 0, y: 0 };
      }}
    >
      <circleshape fill="blue" width={48} height={48} offset={drag} />
    </zstack>
    <zstack
      width={240}
      height={160}
      background="quaternarySystemFill"
      radius={16}
      onmagnify={({ detail: event }) =>
        (zoom = event.phase === "ended" ? 1 : event.magnification)}
      onrotate={({ detail: event }) =>
        (angle = event.phase === "ended" ? 0 : event.degrees)}
    >
      <roundedrectangle
        fill="green"
        width={80}
        height={80}
        scale={zoom}
        rotation={angle}
      />
    </zstack>
    <div class="overflow-x-auto" height={56} indicators={false}>
      <hstack spacing={8} padding>
        {#each Array.from({ length: 12 }, (_, index) => index + 1) as item (item)}
          <p
            padding
            background="blue"
            color="white"
            radius={8}
            visibilitythreshold={0.5}
            onscrollvisibility={({ detail: event }) => {
              shown = event.visible ? item : shown;
            }}
          >
            {item}
          </p>
        {/each}
      </hstack>
    </div>
    <p font="caption" color="secondary">Last chip seen: {shown}</p>
    <button pressed={{ scale: 0.95 }} hovered={{ opacity: 0.8 }}>
      <p
        padding
        background="blue"
        color="white"
        radius={8}
        pressed={{ color: "yellow" }}
      >
        Press or hover
      </p>
    </button>
    <hstack spacing={12}>
      <button variant="bordered" hovereffect="lift">Lift</button>
      <button variant="bordered" hovereffect="highlight">Highlight</button>
      <button variant="bordered" hovereffect={false}>No effect</button>
    </hstack>
  </vstack>
</div>
```

### Gesture composition

| Attribute | Type                                                                                       | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gesture` | `{ priority?: "normal" \| "high" \| "simultaneous"; sequence?: [ "longpress", "drag" ]; }` | This sets how the element's gestures share a touch with gestures on the elements inside it. `priority` is `normal`, so an element inside wins; `high`, so this element wins; or `simultaneous`, so both get the touch. Without a `priority`, taps and long presses are `normal`, while drags, pinches, and rotations are `simultaneous`. With `sequence: ["longpress", "drag"]`, the drag and its `onpointerdown` start only after `onlongpress`, so that the user can hold the element to pick it up and then drag it. Where both gestures sit on one element, a long press always wins over a tap. |

```svelte
<script lang="ts">
  let taps = $state(0);
  let presses = $state(0);
  let knob = $state(0);
  let knobStart: number | null = null;
  let scrolled = $state(0);
  let lifted = $state(false);
  let drags = $state(0);
  let lift = $state({ x: 0, y: 0 });
  let liftStart: { x: number; y: number } | null = null;
  const priorities = ["normal", "high", "simultaneous"] as const;
  let priority: (typeof priorities)[number] = $state("normal");
  let outer = $state(0);
  let inner = $state(0);
</script>

<div class="overflow-y-auto">
  <vstack spacing={16} padding alignment="leading">
    <p font="headline">Tap or hold</p>
    <p
      testid="conflict-card"
      padding
      background="mint"
      radius={8}
      onclick={() => (taps += 1)}
      onlongpress={() => (presses += 1)}
    >
      Tap or hold the card
    </p>
    <p testid="conflict-result" font="caption" color="secondary">
      Taps: {taps}, long presses: {presses}
    </p>
    <p font="headline">Drag inside a scroll view</p>
    <div
      class="overflow-x-auto"
      height={72}
      onscroll={({ detail: scroll }) => (scrolled = Math.round(scroll.x))}
    >
      <hstack spacing={8} padding>
        <circleshape
          testid="knob"
          aria-label="Knob"
          fill="blue"
          width={56}
          height={56}
          onpointerdown={(event) => (knobStart = event.offsetX)}
          onpointermove={(event) => {
            if (knobStart != null) knob = Math.round(event.offsetX - knobStart);
          }}
          onpointerup={() => (knobStart = null)}
        />
        {#each Array.from({ length: 10 }, (_, index) => index + 1) as item (item)}
          <p padding background="quaternarySystemFill" radius={8}>{item}</p>
        {/each}
      </hstack>
    </div>
    <p testid="knob-result" font="caption" color="secondary">
      Knob distance: {knob}, scroll distance: {scrolled}
    </p>
    <p font="headline">A tap inside a tap</p>
    <select
      value={priority}
      variant="segmented"
      onchange={(event) =>
        (priority =
          priorities.find((name) => name === event.currentTarget.value) ??
          priority)}
    >
      <option value="normal">Normal</option>
      <option value="high">High</option>
      <option value="simultaneous">Simultaneous</option>
    </select>
    <vstack
      padding
      background="mint"
      radius={8}
      gesture={{ priority }}
      onclick={() => (outer += 1)}
    >
      <p
        testid="inner-card"
        padding
        background="yellow"
        radius={8}
        onclick={() => (inner += 1)}
      >
        Tap the inner card
      </p>
    </vstack>
    <p testid="nested-result" font="caption" color="secondary">
      Outer taps: {outer}, inner taps: {inner}
    </p>
    <p font="headline">Hold, then drag</p>
    <p
      testid="lift-card"
      padding
      background={lifted ? "orange" : "yellow"}
      radius={8}
      offset={lift}
      gesture={{ sequence: ["longpress", "drag"] }}
      onlongpress={() => (lifted = true)}
      onpointerdown={(event) =>
        (liftStart = { x: event.offsetX, y: event.offsetY })}
      onpointermove={(event) => {
        if (liftStart == null) return;
        drags += 1;
        lift = {
          x: event.offsetX - liftStart.x,
          y: event.offsetY - liftStart.y,
        };
      }}
      onpointerup={() => {
        drags += 1;
        liftStart = null;
        lifted = false;
        lift = { x: 0, y: 0 };
      }}
    >
      Hold, then drag
    </p>
    <p testid="lift-result" font="caption" color="secondary">
      Picked up: {lifted ? "yes" : "no"}, drag events: {drags}
    </p>
  </vstack>
</div>
```

### Drag and drop

| Attribute     | Type                           | Description                                                                                                                                                                                                                                                                                                                                                                       |
| ------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `draggable`   | `boolean \| "true" \| "false"` | Set `true` to turn dragging on, which lets the user touch and hold the element and drag it onto another element, the way it works on the web. `ondragstart` puts the data to carry in `event.dataTransfer`, and other apps also accept data in `text/plain` as dropped text. If you want to show something other than the element under the finger, add an `sn-drag-image` child. |
| `slot`        | `string`                       | Places the element in a named part of its parent, not among its children, such as `preview` inside an `sn-context-menu`.                                                                                                                                                                                                                                                          |
| `ondragstart` | `EventHandler<DragEvent>`      | Runs when the user starts dragging the element, which needs `draggable`, so you can put the data to carry in `event.dataTransfer` with `setData(format, data)` (calling `preventDefault()` here sends the drag with no data).                                                                                                                                                     |
| `ondragenter` | `EventHandler<DragEvent>`      | Runs when a drag moves onto the element, so the element can highlight itself, and the element takes drops while it has `ondrop`, `ondragenter`, `ondragover`, or `ondragleave`.                                                                                                                                                                                                   |
| `ondragover`  | `EventHandler<DragEvent>`      | Runs when a drag moves over the element, right after `ondragenter`, and a drop is allowed without calling `preventDefault()` here, so web code that calls it still works.                                                                                                                                                                                                         |
| `ondragleave` | `EventHandler<DragEvent>`      | Runs when a drag leaves the element or drops on it.                                                                                                                                                                                                                                                                                                                               |
| `ondrop`      | `EventHandler<DragEvent>`      | Runs when the user drops on the element, with the dropped data in `event.dataTransfer`, where `getData(format)` returns the first item's data in that format and `items` lists every item's data, and with the drop position in `offsetX` and `offsetY`. Text and links from other apps arrive as `text/plain` (links also as `text/uri-list`).                                   |

```svelte
<script lang="ts">
  const fruits = [
    { name: "Apple", color: "red" },
    { name: "Pear", color: "green" },
    { name: "Plum", color: "purple" },
  ] as const;
  const basket: Array<string> = $state([]);
  let isTargeted = $state(false);
  let highlights = $state(0);

  function drop(event: DragEvent): void {
    const name = event.dataTransfer?.getData("text/plain") ?? "";
    if (name !== "") basket.push(name);
  }
</script>

<vstack spacing={16} padding alignment="leading">
  <p font="headline">Drag a fruit into the basket</p>
  <hstack spacing={8}>
    {#each fruits as fruit (fruit.name)}
      <p
        testid={`fruit-${fruit.name}`}
        padding
        color="white"
        background={fruit.color}
        radius={8}
        draggable="true"
        ondragstart={(event) => {
          event.dataTransfer?.setData(
            "application/json",
            JSON.stringify(fruit),
          );
          event.dataTransfer?.setData("text/plain", fruit.name);
        }}
      >
        {fruit.name}
      </p>
    {/each}
    <p
      testid="fruit-word"
      padding
      background="secondarySystemBackground"
      radius={8}
      draggable="true"
      ondragstart={(event) =>
        event.dataTransfer?.setData("text/plain", "Banana")}
    >
      Banana
    </p>
  </hstack>
  <vstack
    spacing={8}
    padding
    maxwidth="infinity"
    minheight={120}
    background={isTargeted ? "mint" : "secondarySystemBackground"}
    radius={12}
    ondragenter={() => {
      isTargeted = true;
      highlights += 1;
    }}
    ondragover={(event) => event.preventDefault()}
    ondragleave={() => (isTargeted = false)}
    ondrop={drop}
  >
    <sn-icon name="sf:basket" font="largeTitle" color="secondary" />
    <p testid="basket-contents">
      {basket.length === 0 ? "The basket is empty" : basket.join(", ")}
    </p>
    <sn-context-menu>
      <button role="destructive" onclick={() => basket.splice(0)}>
        <sn-label title="Empty the basket" icon="sf:trash" />
      </button>
      <vstack slot="preview" spacing={8} padding={24}>
        <sn-icon name="sf:basket.fill" font="largeTitle" color="accent" />
        <p font="headline">{basket.length} in the basket</p>
      </vstack>
    </sn-context-menu>
  </vstack>
  <p testid="basket-highlights" font="caption" color="secondary">
    Highlights: {highlights}
  </p>
</vstack>
```

### Hardware keyboards

| Attribute      | Type                                 | Description                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `focusable`    | `boolean`                            | Lets the element take focus from a hardware keyboard, so `onkeydown`, `focused`, `onfocus`, and `onblur` work on it. Fields can always take focus.                                                                                                                                                                                                            |
| `focused`      | `boolean`                            | Whether the field, or an element with `focusable`, has keyboard focus.                                                                                                                                                                                                                                                                                        |
| `bind:focused` | `boolean`                            | Keeps your state in sync with `focused`, in both directions.                                                                                                                                                                                                                                                                                                  |
| `onfocus`      | `(event: CustomEvent<null>) => void` | Runs when the field, or an element with `focusable`, gains keyboard focus.                                                                                                                                                                                                                                                                                    |
| `onblur`       | `(event: CustomEvent<null>) => void` | Runs when the field, or an element with `focusable`, loses keyboard focus.                                                                                                                                                                                                                                                                                    |
| `onkeydown`    | `EventHandler<KeyboardEvent>`        | Runs when the user presses a key on a hardware keyboard while this element or an element inside it has focus, and again while the key repeats, with `key` as the DOM key name (such as `ArrowLeft` or `Enter`), and `repeat` is `true` while it repeats. Calling `preventDefault()` handles the key, which keeps the elements around this one from seeing it. |
| `keys`         | `Array<KeyName>`                     | The keys that `onkeydown` handles, such as `["left", "right"]` or `["a"]`. These keys stop at this element, so nothing around it sees them. Without `keys`, `onkeydown` sees every key and still passes each one on.                                                                                                                                          |
| `onsubmit`     | `(event: CustomEvent<null>) => void` | Runs when the user presses Return in a text field inside the element, like `onsubmit` on the field itself.                                                                                                                                                                                                                                                    |
| `submitscope`  | `boolean`                            | Stops Return in the text fields inside this element from running `onsubmit` on elements around it. The fields' own `onsubmit`, and this element's, still run.                                                                                                                                                                                                 |

```svelte
<script lang="ts">
  let saves = $state(0);
  let closes = $state(0);
  let position = $state(0);
  let lastKey = $state("none");
  let trackFocused = $state(false);
  let name = $state("");
  let naming = $state(false);
  let saved = $state("nothing");
  let query = $state("");
  let searches = $state(0);
</script>

<div class="overflow-y-auto">
  <vstack spacing={16} padding alignment="leading">
    <p font="headline">Shortcuts</p>
    <hstack spacing={12}>
      <button variant="bordered" shortcut="cmd+s" onclick={() => (saves += 1)}
        >Save</button
      >
      <button variant="bordered" shortcut="cancel" onclick={() => (closes += 1)}
        >Close</button
      >
    </hstack>
    <p testid="shortcut-result" font="caption" color="secondary">
      Saves: {saves}, closes: {closes}
    </p>
    <p font="headline">Key presses</p>
    <hstack
      testid="track"
      focusable
      focused={trackFocused}
      onfocus={() => (trackFocused = true)}
      onblur={() => (trackFocused = false)}
      keys={["left", "right"]}
      onkeydown={(event) => {
        position += event.key === "ArrowRight" ? 1 : -1;
        lastKey = [
          ...(event.metaKey ? ["cmd"] : []),
          ...(event.shiftKey ? ["shift"] : []),
          ...(event.altKey ? ["option"] : []),
          ...(event.ctrlKey ? ["ctrl"] : []),
          event.key,
        ].join("+");
      }}
      padding
      background={trackFocused ? "mint" : "quaternarySystemFill"}
      radius={8}
    >
      <p>Press ← or → to move: {position}</p>
    </hstack>
    <button variant="bordered" onclick={() => (trackFocused = true)}
      >Focus the track</button
    >
    <p testid="keypress-result" font="caption" color="secondary">
      Position: {position}, last key: {lastKey}
    </p>
    <p font="headline">Submitting a form</p>
    <vstack spacing={8} onsubmit={() => (saved = name)}>
      <input
        testid="name-field"
        placeholder="Name"
        bind:value={name}
        bind:focused={naming}
      />
      {#if naming}
        <p font="caption" color="secondary">Press Return to save the name.</p>
      {/if}
      <vstack submitscope>
        <input
          testid="search-field"
          placeholder="Search"
          bind:value={query}
          onchange={() => (searches += 1)}
        />
      </vstack>
    </vstack>
    <p testid="submit-result" font="caption" color="secondary">
      Saved: {saved}, searches: {searches}
    </p>
  </vstack>
</div>
```

### Focus across fields

| Attribute    | Type                       | Description                                                                                                                                                                 |
| ------------ | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `focus`      | `string \| number \| null` | The `focusid` of the field inside this element that has keyboard focus, or `null` when none does. Set it to move focus to that field, or to `null` to dismiss the keyboard. |
| `bind:focus` | `string \| number \| null` | Keeps your state in sync with `focus`, in both directions.                                                                                                                  |
| `focusid`    | `string \| number`         | The value that the `focus` of the element around this one takes while this field, or an element with `focusable`, has keyboard focus.                                       |

```svelte
<script lang="ts">
  let field: string | number | null = $state(null);
  let email = $state("");
  let password = $state("");
  let filter = $state("");
  let moves = $state(0);
  let last = $state("none");
</script>

<div class="overflow-y-auto">
  <vstack spacing={16} padding alignment="leading">
    <p font="headline">Sign up</p>
    <vstack spacing={8} bind:focus={field}>
      <input
        testid="email-field"
        focusid="email"
        placeholder="Email"
        bind:value={email}
        onchange={() => (field = "password")}
      />
      <input
        type="password"
        testid="password-field"
        focusid="password"
        placeholder="Password"
        bind:value={password}
      />
    </vstack>
    <hstack spacing={12}>
      <button variant="bordered" onclick={() => (field = "email")}
        >Edit email</button
      >
      <button variant="bordered" onclick={() => (field = null)}>Done</button>
    </hstack>
    <p testid="focus-result" font="caption" color="secondary">
      Focused: {field ?? "none"}
    </p>
    <p font="headline">Following focus</p>
    <div
      focus={null}
      onfocusin={(event) => {
        moves += 1;
        last = event.target.getAttribute("focusid") ?? "none";
      }}
      onfocusout={() => {
        moves += 1;
        last = "none";
      }}
    >
      <input
        testid="filter-field"
        focusid={1}
        placeholder="Filter"
        bind:value={filter}
      />
    </div>
    <p testid="follow-result" font="caption" color="secondary">
      Focus changes: {moves}, last: {last}
    </p>
  </vstack>
</div>
```

### Appearing, tasks, and size

| Attribute                 | Type                                                  | Description                                                                                                                                                                                                                                                                                                |
| ------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onappear`                | `(event: CustomEvent<null>) => void`                  | Runs when SwiftUI shows the element, such as when a list row scrolls into view.                                                                                                                                                                                                                            |
| `ondisappear`             | `(event: CustomEvent<null>) => void`                  | Runs when SwiftUI hides the element.                                                                                                                                                                                                                                                                       |
| `ontask`                  | `(event: CustomEvent<AbortSignal>) => unknown`        | Runs when the element appears, like SwiftUI's `.task`. The `AbortSignal` it receives aborts when the element disappears or when `taskid` changes.                                                                                                                                                          |
| `taskid`                  | `string \| number \| boolean \| null`                 | Runs `ontask` again whenever this value changes. The previous run is canceled first.                                                                                                                                                                                                                       |
| `onresize`                | `(event: CustomEvent<Size>) => void`                  | Runs with the element's `{ width, height }` in points when it first appears and whenever its size changes.                                                                                                                                                                                                 |
| `onreservedregionschange` | `(event: CustomEvent<Array<ReservedRegion>>) => void` | Called with the reserved regions that overlap the element, such as an iPhone Duo's fold or the Dynamic Island, when the element first appears and whenever they change. Frames are in the element's coordinates, and inactive regions come with `active: false`. Before iOS 27.1 the list is always empty. |

```svelte
<script lang="ts">
  import type { ReservedRegion } from "@sveltenative/swiftui";
  import { env } from "@sveltenative/swiftui/env";

  const rows = Array.from({ length: 40 }, (_, index) => index + 1);
  let width = $state(0);
  let city = $state<string | number>("Paris");
  let status = $state("");
  let visible = $state(0);
  let regions = $state<Array<ReservedRegion>>();

  function describe(found: ReadonlyArray<ReservedRegion>): string {
    if (found.length === 0) return "none";
    return found
      .map(
        (region) =>
          `${region.kind}${region.active ? "" : " (inactive)"} at ${Math.round(region.x)}, ${Math.round(region.y)}, ${Math.round(region.width)}×${Math.round(region.height)}`,
      )
      .join("; ");
  }

  async function load(signal: AbortSignal) {
    status = "Loading…";
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!signal.aborted) status = `Loaded the weather for ${city}`;
  }
</script>

<vstack
  spacing={16}
  padding
  onresize={({ detail: size }) => (width = Math.round(size.width))}
  onreservedregionschange={({ detail: found }) => (regions = found)}
>
  <p>This stack is {width} points wide.</p>
  <select
    value={city}
    variant="segmented"
    onchange={(event) => (city = event.currentTarget.value)}
  >
    <option value="Paris">Paris</option>
    <option value="Tokyo">Tokyo</option>
  </select>
  <p ontask={({ detail }) => load(detail)} taskid={city}>{status}</p>
  <div class="flex h-30 flex-col gap-2 overflow-y-auto">
    {#each rows as row (row)}
      <p onappear={() => visible++} ondisappear={() => visible--}>
        Row {row}
      </p>
    {/each}
  </div>
  <p color="secondary">{visible} rows on screen</p>
  <p testid="root-regions">
    Screen, {Math.round(env.viewportWidth)}×{Math.round(env.viewportHeight)}: {describe(
      env.reservedRegions,
    )}
  </p>
  <p testid="stack-regions">
    This stack: {regions == null ? "waiting" : describe(regions)}
  </p>
</vstack>
```

### Accessibility

| Attribute             | Type                                              | Description                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aria-label`          | `string`                                          | The label that VoiceOver reads for the element, in place of its own label.                                                                                                                                                                                                                                        |
| `aria-valuetext`      | `string`                                          | The value that VoiceOver reads for the element, such as a rating.                                                                                                                                                                                                                                                 |
| `aria-valuenow`       | `number`                                          | The current value of a `role="slider"` element, which VoiceOver reads unless `aria-valuetext` is set.                                                                                                                                                                                                             |
| `aria-valuemin`       | `number`                                          | The lowest value of a `role="slider"` element.                                                                                                                                                                                                                                                                    |
| `aria-valuemax`       | `number`                                          | The highest value of a `role="slider"` element.                                                                                                                                                                                                                                                                   |
| `aria-description`    | `string`                                          | A description that VoiceOver reads after the label, such as what happens when the user activates the element.                                                                                                                                                                                                     |
| `a11yinputlabels`     | `Array<string>`                                   | The names that Voice Control accepts for the element, in addition to its label.                                                                                                                                                                                                                                   |
| `role`                | `AriaRole`                                        | What the element is to VoiceOver: `button`, `link`, `img`, `heading`, `searchbox`, a toggle as `switch` or `checkbox`, or `slider`. A `slider` reads as one element whose value is its `aria-valuetext` or `aria-valuenow`, and VoiceOver's swipe up and down reach its `onkeydown` as `ArrowUp` and `ArrowDown`. |
| `aria-level`          | `1 \| 2 \| 3 \| 4 \| 5 \| 6`                      | The level of a `role="heading"` element, from `1` to `6`. Without it, the heading has no level.                                                                                                                                                                                                                   |
| `aria-selected`       | `AriaBoolean`                                     | Whether the element is selected, such as the current choice in a group of buttons.                                                                                                                                                                                                                                |
| `aria-pressed`        | `AriaBoolean \| "mixed"`                          | Makes the element a toggle button, which VoiceOver reads as selected while it's pressed.                                                                                                                                                                                                                          |
| `aria-checked`        | `AriaBoolean \| "mixed"`                          | Whether a `checkbox` or `switch` is checked, which VoiceOver reads as selected.                                                                                                                                                                                                                                   |
| `aria-modal`          | `AriaBoolean`                                     | Marks the element as modal, so VoiceOver ignores the elements beside it.                                                                                                                                                                                                                                          |
| `a11ytraits`          | `NativeTrait \| Array<NativeTrait>`               | Adds accessibility traits that no ARIA role or state covers, such as `startsMediaSession` or `keyboardKey`.                                                                                                                                                                                                       |
| `a11yremovetraits`    | `AccessibilityTrait \| Array<AccessibilityTrait>` | Removes accessibility traits from the element: `button`, `header`, `link`, `image`, `selected`, `modal`, `toggle`, `searchField`, or a name that `a11ytraits` takes.                                                                                                                                              |
| `a11ychildren`        | `"combine" \| "contain" \| "ignore"`              | How the children are grouped for VoiceOver: `combine` merges them into one element, `contain` groups them under the element, and `ignore` hides them behind the element's own label.                                                                                                                              |
| `aria-hidden`         | `AriaBoolean`                                     | Hides the element from assistive technologies when `true`.                                                                                                                                                                                                                                                        |
| `a11yactions`         | `Array<string>`                                   | The names of custom actions that VoiceOver lists in its Actions rotor. Each one calls `ona11yaction` with its name.                                                                                                                                                                                               |
| `ona11yaction`        | `(event: CustomEvent<string>) => void`            | Runs when the user picks one of the `a11yactions` from the VoiceOver rotor, with that action's name.                                                                                                                                                                                                              |
| `ona11yactivate`      | `(event: CustomEvent<null>) => void`              | Runs when VoiceOver activates the element by default, such as with a double tap.                                                                                                                                                                                                                                  |
| `ona11yescape`        | `(event: CustomEvent<null>) => void`              | Runs when the VoiceOver escape gesture is used on the element.                                                                                                                                                                                                                                                    |
| `ona11ymagictap`      | `(event: CustomEvent<null>) => void`              | Runs when the VoiceOver magic tap gesture is used on the element.                                                                                                                                                                                                                                                 |
| `a11yfocused`         | `boolean`                                         | Whether VoiceOver focus is on the element. Set it to `true` to move VoiceOver focus to the element, for example to the first result after a search.                                                                                                                                                               |
| `bind:a11yfocused`    | `boolean`                                         | Keeps your state in sync with `a11yfocused`, in both directions.                                                                                                                                                                                                                                                  |
| `ona11yfocusedchange` | `(event: CustomEvent<boolean>) => void`           | Runs when VoiceOver focus moves onto the element or off it, with whether the element has VoiceOver focus now.                                                                                                                                                                                                     |
| `a11yrotors`          | `string \| Array<string>`                         | The names of the custom VoiceOver rotors on this element. Each rotor lists the elements inside it whose `a11yrotor` has the same name.                                                                                                                                                                            |
| `a11yrotor`           | `string \| Array<string>`                         | The custom rotor, or rotors, that this element appears in. The rotor is declared with `a11yrotors` on a containing element.                                                                                                                                                                                       |
| `a11ylinkedgroup`     | `string`                                          | Links this element with the other elements that have the same value, so VoiceOver users can move between them even when they sit apart on screen.                                                                                                                                                                 |
| `testid`              | `string`                                          | The accessibility identifier for UI tests. On a container, it applies to the children too, unless `a11ychildren` is `contain`.                                                                                                                                                                                    |

```svelte
<script lang="ts">
  let rating = $state(3);
  let favorite = $state(false);
  let playing = $state(false);
  let shared = $state(false);
  let isTitleFocused = $state(true);
  let isSummaryFocused = $state(false);
  let remember = $state(false);
  let size = $state("M");
  let showsCard = $state(false);

  function adjust(event: KeyboardEvent): void {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key] ?? 0;
    rating = Math.min(5, Math.max(1, rating + step));
  }
</script>

<vstack
  alignment="leading"
  spacing={16}
  padding
  ona11ymagictap={() => (playing = !playing)}
  ona11yescape={() => (favorite = false)}
>
  <vstack bind:a11yfocused={isTitleFocused}>
    <p font="title2" weight="bold" role="heading" aria-level={1}>
      Accessibility
    </p>
  </vstack>
  <hstack
    testid="rating"
    font="title"
    role="slider"
    aria-label="Rating"
    aria-valuenow={rating}
    aria-valuemin={1}
    aria-valuemax={5}
    aria-valuetext="{rating} of 5 stars"
    onkeydown={adjust}
  >
    {#each [1, 2, 3, 4, 5] as star (star)}
      <button variant="plain" onclick={() => (rating = star)}>
        <sn-icon
          name={star <= rating ? "sf:star.fill" : "sf:star"}
          color="yellow"
        />
      </button>
    {/each}
  </hstack>
  <hstack
    testid="favorite"
    a11ychildren="combine"
    aria-description="Adds the article to your favorites"
    a11yinputlabels={["Favorite", "Heart"]}
    role="button"
    aria-pressed={favorite}
    a11yremovetraits="image"
    a11yactions={["Share"]}
    ona11yaction={() => (shared = true)}
    ona11yactivate={() => (favorite = !favorite)}
    onclick={() => (favorite = !favorite)}
  >
    <sn-icon name={favorite ? "sf:heart.fill" : "sf:heart"} color="pink" />
    <p>Favorite</p>
  </hstack>
  <hstack
    testid="remember"
    role="checkbox"
    aria-checked={remember}
    a11ychildren="combine"
    onclick={() => (remember = !remember)}
  >
    <sn-icon name={remember ? "sf:checkmark.square.fill" : "sf:square"} />
    <p>Remember me</p>
  </hstack>
  <hstack spacing={8}>
    {#each ["S", "M", "L"] as choice (choice)}
      <button
        variant="bordered"
        aria-selected={choice === size}
        onclick={() => (size = choice)}
      >
        {choice}
      </button>
    {/each}
  </hstack>
  <button variant="bordered" onclick={() => (showsCard = true)}>
    Show a modal card
  </button>
  {#if showsCard}
    <vstack
      testid="modal-card"
      aria-modal="true"
      padding
      background="secondarySystemBackground"
    >
      <p>VoiceOver stays inside this card until you close it.</p>
      <button onclick={() => (showsCard = false)}>Close</button>
    </vstack>
  {/if}
  <p style="reading-order: -1">VoiceOver reads this line first.</p>
  <sn-icon name="sf:sparkles" aria-hidden="true" />
  <button variant="bordered" onclick={() => (isSummaryFocused = true)}>
    Read the summary
  </button>
  <p
    testid="summary"
    a11yfocused={isSummaryFocused}
    ona11yfocusedchange={({ detail: focused }) => (isSummaryFocused = focused)}
  >
    3 items, $12.50 in total
  </p>
  <button
    variant="bordered"
    a11ytraits="startsMediaSession"
    onclick={() => (playing = !playing)}
  >
    {playing ? "Pause" : "Play"}
  </button>
  <p color="secondary">
    {playing ? "Playing" : "Paused"}{shared ? ", shared" : ""}
  </p>
  <vstack spacing={4} a11yrotors={["Warnings"]}>
    <p a11yrotor="Warnings" color="orange">Battery is low</p>
    <p>Backup finished</p>
    <p a11yrotor="Warnings" aria-label="Storage almost full" color="orange">
      Storage: 95%
    </p>
  </vstack>
  <hstack spacing={24}>
    <p a11ylinkedgroup="total" weight="semibold">Total</p>
    <spacer></spacer>
    <p a11ylinkedgroup="total">$12.50</p>
  </hstack>
</vstack>
```

### Grid cells

| Attribute         | Type                  | Description                                                                        |
| ----------------- | --------------------- | ---------------------------------------------------------------------------------- |
| `colspan`         | `number`              | The number of grid columns the element spans inside a `grid`.                      |
| `columnalignment` | `HorizontalAlignment` | The alignment of the element's whole column inside a `grid`.                       |
| `cellanchor`      | `UnitPointName`       | Where the element sits inside its grid cell, as a unit point such as `topLeading`. |

```svelte
<grid alignment="leading" hspacing={16} vspacing={12} padding>
  <gridrow>
    <p weight="semibold" columnalignment="trailing">Name</p>
    <p>Ada Lovelace</p>
  </gridrow>
  <gridrow>
    <p weight="semibold">Born</p>
    <p>1815</p>
  </gridrow>
  <gridrow>
    <circleshape fill="teal" width={12} height={12} cellanchor="topTrailing" />
    <p>Wrote the first published algorithm for a computing machine.</p>
  </gridrow>
  <gridrow>
    <p colspan={2} maxwidth="infinity" padding={8} background="yellow">
      Spans both columns
    </p>
  </gridrow>
</grid>
```

### List rows

| Attribute           | Type               | Description                                                                                                                  |
| ------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `tag`               | `string \| number` | Identifies a list row for selection, as a string or a number. `onselectionchange` receives this tag.                         |
| `rowinsets`         | `Insets`           | The insets of a list row: a number, or `{ top, leading, bottom, trailing }`, with `horizontal` and `vertical` as shorthands. |
| `rowseparator`      | `BarVisibility`    | Shows or hides the separator below a list row: `visible`, `hidden`, or `automatic`, or a boolean.                            |
| `rowseparatortint`  | `Color`            | The color of a list row's separator.                                                                                         |
| `rowbackground`     | `ShapeStyle`       | The background style of a list row.                                                                                          |
| `deletedisabled`    | `boolean`          | Keeps the user from deleting the row with a swipe or in edit mode.                                                           |
| `movedisabled`      | `boolean`          | Keeps the user from moving the row in edit mode.                                                                             |
| `selectiondisabled` | `boolean`          | Keeps the user from selecting the row in a list that has a `selection`. The row still shows and takes taps.                  |

```svelte
<script lang="ts">
  import { move } from "@sveltenative/swiftui";

  let rows = $state(["Pinned", "Second", "Third", "Fourth"]);
  let selected = $state<string | number | null>(null);
</script>

<sn-list
  selection={selected}
  onselectionchange={({ detail: tag }) => (selected = tag)}
  ondelete={({ detail: indices }) =>
    (rows = rows.filter((_, index) => !indices.includes(index)))}
  onmove={({ detail: { from, to } }) => move(rows, from, to)}
>
  {#each rows as row (row)}
    <p
      tag={row}
      deletedisabled={row === "Pinned"}
      selectiondisabled={row === "Pinned"}
      movedisabled={row === "Pinned"}
      rowbackground={row === "Pinned" ? "#FFCC0033" : undefined}
      rowseparatortint="orange"
    >
      {row}
    </p>
  {/each}
  <p
    testid="selected"
    color="secondary"
    rowinsets={{ vertical: 16, horizontal: 32 }}
    rowseparator="hidden"
    deletedisabled
    movedisabled
  >
    Selected: {selected ?? "nothing"}
  </p>
</sn-list>
```

### Environment and feedback

| Attribute                 | Type                                                                   | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lang`                    | `string`                                                               | The locale of the element and everything inside it, such as `ar` or `en-US`. SwiftUI uses it to format dates and numbers, and text inside the element is shaped for that language, so that Turkish `f` and dotted `i` stay apart. Without `lang`, text is shaped for the app's preferred localization, as SwiftUI shapes a string literal. An empty `lang=""` shapes text without a language, as SwiftUI shapes `Text(verbatim:)` and text from a `String` variable, so the font can join `f` and `i` into a ligature. |
| `dir`                     | `"ltr" \| "rtl"`                                                       | The layout direction of the element and everything inside it: `ltr` or `rtl`.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `dynamictypesize`         | `DynamicTypeSize \| { min?: DynamicTypeSize; max?: DynamicTypeSize; }` | Pins the Dynamic Type size, such as `xLarge`, or keeps it within `{ min, max }`. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `colorscheme`             | `"light" \| "dark"`                                                    | Forces `light` or `dark` mode on the element and everything inside it.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `preferredcolorscheme`    | `"light" \| "dark"`                                                    | Asks the window, sheet, or popover that contains the element to use `light` or `dark` mode.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `redacted`                | `boolean \| RedactionReason \| Array<RedactionReason>`                 | Draws the text and images inside the element as gray placeholder shapes, like SwiftUI's `redacted(reason:)`, for a loading skeleton. A bare attribute or `placeholder` hides everything except elements with `unredacted` or `privacysensitive`. `privacy` hides only `privacysensitive` elements. Pass a list to combine reasons, or `false` to turn it off.                                                                                                                                                          |
| `unredacted`              | `boolean`                                                              | Shows the element normally inside a `redacted` element.                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `privacysensitive`        | `boolean`                                                              | Marks the element as private, like SwiftUI's `privacySensitive`. Only `redacted="privacy"` hides it, and a `placeholder` redaction leaves it visible.                                                                                                                                                                                                                                                                                                                                                                  |
| `labelshidden`            | `boolean`                                                              | Hides the built-in labels of the toggles, pickers, sliders, steppers, and date pickers inside the element, like SwiftUI's `labelsHidden`, so you can put your own label next to the control. VoiceOver still reads the hidden label. Set it to `false` on an element inside to show the labels there again.                                                                                                                                                                                                            |
| `disabled`                | `boolean`                                                              | Disables every control inside the element.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `sensoryfeedback`         | `SensoryFeedback`                                                      | The haptic feedback to play each time `feedbacktrigger` changes: a name such as `success` or `impact`, or an object describing an impact. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                              |
| `feedbacktrigger`         | `unknown`                                                              | The value to watch for `sensoryfeedback`. Feedback plays each time it changes. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `scrolldismisseskeyboard` | `"automatic" \| "immediately" \| "interactively" \| "never"`           | Whether scrolling hides the keyboard: `automatic`, `immediately`, `interactively`, or `never`. _iOS-specific._                                                                                                                                                                                                                                                                                                                                                                                                         |

```svelte
<script lang="ts">
  let taps = $state(0);
  let locked = $state(true);
  let darkSheet = $state(false);
  let note = $state("");
  let loading = $state(true);
  let hidden = $state(true);
  let wifi = $state(true);
  let guests = $state(2);
</script>

<div class="overflow-y-auto" scrolldismisseskeyboard="interactively">
  <vstack spacing={16} padding>
    <label>
      <p>Japanese dates</p>
      <input type="date" value="2026-03-14" lang="ja-JP" />
    </label>
    <hstack dir="rtl" spacing={8}>
      <p>1</p>
      <p>2</p>
      <p>3</p>
    </hstack>
    <p dynamictypesize="xxxLarge">Extra large text</p>
    <p dynamictypesize={{ max: "large" }}>Never larger than Large</p>
    <vstack
      colorscheme="dark"
      padding
      background="systemBackground"
      radius={12}
    >
      <p>Always dark</p>
    </vstack>
    <label
      ><input
        type="checkbox"
        checked={locked}
        onchange={(event) => (locked = event.currentTarget.checked)}
      />Lock</label
    >
    <vstack disabled={locked}>
      <button
        variant="bordered"
        sensoryfeedback="success"
        feedbacktrigger={taps}
        onclick={() => taps++}
      >
        Tap for a haptic ({taps})
      </button>
    </vstack>
    <input
      placeholder="Scroll to hide the keyboard"
      value={note}
      oninput={(event) => (note = event.currentTarget.value)}
    />
    <button onclick={() => (darkSheet = true)}>Show a dark sheet</button>
    <vstack spacing={10} labelshidden>
      <hstack>
        <p>Wi-Fi</p>
        <spacer />
        <label
          ><input
            type="checkbox"
            checked={wifi}
            onchange={(event) => (wifi = event.currentTarget.checked)}
          />Wi-Fi</label
        >
      </hstack>
      <hstack>
        <p>Guests</p>
        <spacer />
        <p color="secondary" monospaceddigit>{guests}</p>
        <input
          type="number"
          value={guests}
          min={1}
          max={10}
          onchange={(event) =>
            (guests = event.currentTarget.valueAsNumber || 1)}
        />
      </hstack>
    </vstack>
    <label
      ><input
        type="checkbox"
        checked={loading}
        onchange={(event) => (loading = event.currentTarget.checked)}
      />Show placeholders</label
    >
    <vstack
      alignment="leading"
      spacing={6}
      redacted={loading ? "placeholder" : false}
      testid="order"
    >
      <p font="headline">Order #1042</p>
      <p color="secondary">Three items, arriving Tuesday</p>
      <p unredacted font="caption" color="secondary">Updated just now</p>
    </vstack>
    <label
      ><input
        type="checkbox"
        checked={hidden}
        onchange={(event) => (hidden = event.currentTarget.checked)}
      />Hide private details</label
    >
    <vstack spacing={6} redacted={hidden ? "privacy" : false}>
      <label>
        Name on card
        <output><p>Alex Morgan</p></output>
      </label>
      <label>
        Card number
        <output><p privacysensitive>•••• 4242</p></output>
      </label>
    </vstack>
  </vstack>
</div>
<dialog bind:open={darkSheet} detents={["medium"]}>
  <p preferredcolorscheme="dark">This sheet asks for dark mode.</p>
</dialog>
```

### Liquid Glass

| Attribute                   | Type                                                                                                                                                         | Description                                                                                                                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `glasseffect`               | `boolean \| "regular" \| "clear" \| "identity" \| { variant?: "regular" \| "clear" \| "identity"; tint?: Color; interactive?: boolean; shape?: ClipShape; }` | Draws Liquid Glass behind the element on iOS 26 and later, in a capsule unless a `shape` is set. Earlier versions draw the element without glass. _iOS-specific._                                                                                                             |
| `glassid`                   | `string \| number`                                                                                                                                           | Identifies a glass shape inside an `ios:glass-effect`, so one shape can morph into another as elements appear and disappear. _iOS-specific._                                                                                                                                  |
| `glassunion`                | `string \| number`                                                                                                                                           | Groups elements inside an `ios:glass-effect` so that they share one glass shape. _iOS-specific._                                                                                                                                                                              |
| `backgroundextensioneffect` | `boolean`                                                                                                                                                    | Extends the element into the safe area around it on iOS 26 and later, with a mirrored, blurred copy of the element, like SwiftUI's `backgroundExtensionEffect`. Use it on a hero image under a sidebar or a navigation bar. Earlier iOS versions draw the element without it. |

```svelte
<script lang="ts">
  let expanded = $state(false);
</script>

<vstack spacing={24} maxheight="infinity" framealignment="top">
  <img
    src="asset:Logo"
    fit="fill"
    maxwidth="infinity"
    height={160}
    clipped
    backgroundextensioneffect
    alt="Svelte Native logo"
  />
  <zstack
    padding={32}
    background={{
      linear: ["teal", "indigo"],
      start: "topLeading",
      end: "bottomTrailing",
    }}
    radius={24}
  >
    <ios:glass-effect spacing={20}>
      <hstack spacing={20}>
        <button onclick={() => (expanded = !expanded)}>
          <sn-icon
            name="sf:paintbrush.fill"
            font="title"
            width={56}
            height={56}
            glasseffect={{ interactive: true }}
            glassid="brush"
          />
        </button>
        {#if expanded}
          <sn-icon
            name="sf:eraser.fill"
            font="title"
            width={56}
            height={56}
            glasseffect
            glassid="eraser"
          />
          <sn-icon
            name="sf:scissors"
            font="title"
            width={56}
            height={56}
            glasseffect="clear"
            glassunion="tools"
          />
          <sn-icon
            name="sf:ruler"
            font="title"
            width={56}
            height={56}
            glasseffect="clear"
            glassunion="tools"
          />
        {/if}
      </hstack>
    </ios:glass-effect>
  </zstack>
</vstack>
```

### Phases and keyframes

| Attribute   | Type                                                                                                    | Description                                                                                                                                                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `phases`    | `Array<PhaseStep> \| { steps: Array<PhaseStep>; trigger?: string \| number \| boolean; }`               | Animates the element through a list of steps, like SwiftUI's `phaseAnimator`. An array loops while the element is on screen. `{ steps, trigger }` runs through the steps once each time `trigger` changes, and then rests on the first step. Swift runs the animation, so no JavaScript runs on each frame.     |
| `keyframes` | `{ [Effect in keyof SequenceEffects]?: Array<Keyframe>; } & { trigger?: string \| number \| boolean; }` | Animates each effect along its own track of keyframes, like SwiftUI's `keyframeAnimator`. Each effect, such as `scale` or `x`, takes an array of keyframes. The tracks play once each time `trigger` changes, or loop when there's no `trigger`. Swift runs the animation, so no JavaScript runs on each frame. |

```svelte
<script lang="ts">
  let bounces = $state(0);
  let shakes = $state(0);
</script>

<vstack spacing={32} padding>
  <button
    testid="bounce-button"
    variant="prominent"
    onclick={() => bounces++}
    phases={{
      steps: [
        {},
        { scale: 1.4, animation: { type: "easeOut", duration: 400 } },
        { scale: 1, animation: { type: "bouncy", duration: 500 } },
      ],
      trigger: bounces,
    }}>Bounce</button
  >
  <vstack spacing={12}>
    <p
      testid="shake-label"
      keyframes={{
        x: [
          { value: -40, duration: 150, curve: "linear" },
          { value: 40, duration: 300, curve: "linear" },
          { value: -20, duration: 200, curve: "linear" },
          { value: 0, duration: 150 },
        ],
        trigger: shakes,
      }}
    >
      Shaken {shakes} times
    </p>
    <button testid="shake-button" variant="bordered" onclick={() => shakes++}
      >Shake</button
    >
  </vstack>
  <hstack spacing={8}>
    <sn-icon
      name="sf:heart.fill"
      color="pink"
      font="title"
      label="Heart"
      phases={[
        { opacity: 0.3, scale: 0.9 },
        { opacity: 1, scale: 1.1, animation: { duration: 700 } },
      ]}
    />
    <p color="secondary">Pulses on its own</p>
  </hstack>
</vstack>
```

### Metal shaders

| Attribute | Type                                                                                                                                                      | Description                                                                                                                                                                                                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shader`  | `{ function: string; type?: "color" \| "distortion" \| "layer"; arguments?: Array<ShaderArgument>; maxSampleOffset?: number \| Size; library?: string; }` | Runs a Metal shader on the element, like SwiftUI's `colorEffect`, `distortionEffect`, and `layerEffect`. `function` names a `[[ stitchable ]]` function in the app's Metal library. The JavaScript side only names the function and passes its arguments, and the shader runs on the GPU. |

```svelte
<div class="overflow-y-auto">
  <vstack spacing={24} padding>
    <vstack spacing={8}>
      <img
        testid="duotone-logo"
        src="asset:Logo"
        fit="fit"
        height={120}
        shader={{
          function: "duotone",
          arguments: [{ color: "#1a0a3d" }, { color: "#00ff00" }],
        }}
        alt="Svelte Native logo in duotone"
      />
      <p font="caption" color="secondary">Color shader: duotone</p>
    </vstack>
    <vstack spacing={8}>
      <p
        font="largeTitle"
        weight="bold"
        padding={{ vertical: 12 }}
        shader={{
          function: "wave",
          type: "distortion",
          arguments: ["time", 6],
          maxSampleOffset: { width: 0, height: 6 },
        }}
      >
        Waving text
      </p>
      <p font="caption" color="secondary">
        Distortion shader: a wave that moves over time
      </p>
    </vstack>
    <vstack spacing={8}>
      <img
        src="asset:Logo"
        fit="fit"
        height={120}
        shader={{ function: "pixelate", type: "layer", arguments: [8] }}
        alt="Svelte Native logo, pixelated"
      />
      <p font="caption" color="secondary">Layer shader: pixelate</p>
    </vstack>
  </vstack>
</div>
```

### Popover tips

| Attribute     | Type                                   | Description                                                                              |
| ------------- | -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `popovertip`  | `Tip \| null`                          | A TipKit tip shown in a popover that points at the element, like SwiftUI's `popoverTip`. |
| `ontipaction` | `(event: CustomEvent<string>) => void` | Runs when the user taps one of the tip's `actions`, with that action's `id`.             |

```svelte
<script lang="ts">
  let action = $state("none");
</script>

<vstack spacing={16} padding>
  <button
    variant="bordered"
    popovertip={{
      id: "catalog-share",
      title: "Share a page",
      message: "Send this page to a friend.",
      icon: "sf:square.and.arrow.up",
      actions: [{ id: "later", title: "Maybe later" }],
    }}
    ontipaction={({ detail: id }) => (action = id)}
  >
    <sn-label title="Share" icon="sf:square.and.arrow.up"></sn-label>
  </button>
  <p testid="popover-tip-action" font="footnote" color="secondary">
    Action: {action}
  </p>
</vstack>
```

### Toolbar roles and customization

| Attribute     | Type                                                        | Description                                                                                                                                                                                   |
| ------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `toolbarrole` | `"automatic" \| "navigationStack" \| "browser" \| "editor"` | The role of the toolbar in the screen that contains this element: `automatic`, `navigationStack`, `browser`, or `editor`. On iPad, `browser` and `editor` move the title to the leading edge. |
| `id`          | `string \| number`                                          | Identifies the element as an item of an `sn-toolbar` with a `customizationid`, so the user's customization stays with it.                                                                     |

```svelte
<script lang="ts">
  let count = $state(0);
  let style = $state("Plain");
</script>

<vstack toolbarrole="editor" spacing={8}>
  <p font="largeTitle" weight="bold">{count}</p>
  <p testid="text-style">Style: {style}</p>
  <sn-toolbar visibilitypriority="high">
    <button onclick={() => count++}>
      <sn-icon name="sf:plus" label="Add one"></sn-icon>
    </button>
  </sn-toolbar>
  <sn-toolbar placement="secondaryAction" customizationid="catalog-formatting">
    <button id="bold" onclick={() => (style = "Bold")}>
      <sn-label title="Bold" icon="sf:bold"></sn-label>
    </button>
    <button id="italic" onclick={() => (style = "Italic")}>
      <sn-label title="Italic" icon="sf:italic"></sn-label>
    </button>
    <button id="underline" onclick={() => (style = "Underline")}>
      <sn-label title="Underline" icon="sf:underline"></sn-label>
    </button>
  </sn-toolbar>
</vstack>
```

### Search suggestions

| Attribute    | Type     | Description                                                                                    |
| ------------ | -------- | ---------------------------------------------------------------------------------------------- |
| `completion` | `string` | The text that fills the search field when the user taps this suggestion inside an `sn-search`. |

```svelte
<script lang="ts">
  const cities = ["Amsterdam", "Berlin", "Chicago", "Lisbon", "Tokyo"];
  let query = $state("");
  const suggestions = $derived(
    query === ""
      ? []
      : cities.filter((city) =>
          city.toLowerCase().startsWith(query.toLowerCase()),
        ),
  );
</script>

<sn-list>
  <p color="secondary">Type a letter to see suggestions.</p>
</sn-list>
<sn-search
  value={query}
  oninput={({ detail: value }) => (query = value)}
  prompt="Cities"
>
  {#each suggestions as city (city)}
    <sn-label title={city} icon="sf:building.2" completion={city} />
  {/each}
</sn-search>
```

### CSS

| Attribute | Type     | Description                                                                                                                                                                                                                                                                                                                                                                                     |
| --------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `style`   | `string` | CSS declarations, such as `padding: 8px; background-color: #eee`, that set this element's attributes. A fixed string compiles at build time, and a value that changes, such as `style="width: {w}px"` or a `style:` directive, maps at run time. Explicit attributes on the element take precedence, and declarations without a native equivalent produce a warning. See [Styling](styling.md). |

```svelte
<script lang="ts">
  let width = $state(120);
</script>

<vstack class="card">
  <p class="title">Styled by a style block</p>
  <p>A descendant selector colors this text</p>
  <button class="action" onclick={() => {}}>Hover or press</button>
</vstack>
<p style="padding: 8px; background-color: lavender; border-radius: 8px">
  Styled by a style attribute
</p>
<input
  type="range"
  min={60}
  max={240}
  value={width}
  oninput={(event) => (width = event.currentTarget.valueAsNumber)}
/>
<p>Bar width</p>
<vstack
  aria-hidden="true"
  style="height: 8px; background-color: #0284c7; border-radius: 4px"
  style:width="{width}px"
></vstack>
<p class="caption">The bar's width changes with the slider</p>

<style>
  .card {
    padding: 12px 16px;
    background: #f4f4f5;
    border-radius: 12px;
  }

  .card p {
    color: #3f3f46;
  }

  .title {
    font-weight: bold;
  }

  .card > .action:active {
    opacity: 0.6;
  }

  .caption {
    font-size: 12px;
    color: gray;
  }

  @media (prefers-color-scheme: dark) {
    .card {
      background: #27272a;
    }

    .card p {
      color: #e4e4e7;
    }
  }
</style>
```

### Tailwind CSS

| Attribute   | Type                            | Description                                                                                                                                                                                                                                                                                                                                                              |
| ----------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `class`     | `string`                        | Tailwind CSS utility classes, such as `p-4 bg-white dark:bg-neutral-800`, that set this element's attributes. They're resolved at build time, and explicit attributes on the element take precedence. Utilities without a native equivalent produce a build warning. See [Tailwind CSS](tailwind.md).                                                                    |
| `margin`    | `Margin`                        | The space outside the element, in points. A number sets every edge, and an object such as `{ horizontal: 16, top: 4 }` sets each edge separately. An edge can also be `"auto"`, which shares the free space and centers the element along that axis, so `margin="auto"` centers it on both axes. Margin sits outside the background, border, and shadow, unlike padding. |
| `boxsizing` | `"content-box" \| "border-box"` | How a width or height is measured. `border-box` counts the padding and border inside the size, as CSS does, and `content-box` adds them outside it. The sizing classes set `border-box`, and the default is `content-box`.                                                                                                                                               |

```svelte
<hstack class="items-center gap-2">
  <button
    class="cursor-pointer p-2 text-neutral-800 opacity-80 transition-opacity hover:opacity-100 active:opacity-100 dark:text-neutral-50"
    onclick={() => {}}
  >
    <sn-icon
      name="sf:plus.diamond"
      size={20}
      weight="semibold"
      label="Suggest a word"
    />
  </button>
  <button
    class="cursor-pointer p-2 text-neutral-800 opacity-80 transition-opacity hover:opacity-100 active:opacity-100 dark:text-neutral-50"
    onclick={() => {}}
  >
    <sn-icon
      name="sf:envelope"
      size={20}
      weight="semibold"
      label="Contact us"
    />
  </button>
</hstack>
<div
  class="@container mt-2 flex flex-col gap-2 rounded-lg border-t border-neutral-300 pt-2 dark:border-neutral-700"
>
  <p boxsizing="border-box" width={160} border={{ width: 2, color: "orange" }}>
    Sized with its border inside
  </p>
  <p
    margin={{ horizontal: "auto" }}
    balanced
    class="text-sm text-neutral-600 dark:text-neutral-300"
  >
    Centered with margin, and balanced across its lines
  </p>
  <p class="self-end text-sm text-neutral-600 dark:text-neutral-300">
    Aligned to the end of the stack
  </p>
  <p class="text-sm text-neutral-600 dark:text-neutral-300">
    Borders take space, like padding
  </p>
</div>
<hstack class="mt-2 items-start gap-3">
  <vstack class="items-center gap-1">
    <vstack
      class="h-12 w-12 rounded-lg bg-red-500"
      testid="original-tile"
      aria-label="Red tile"
    />
    <p class="text-xs">Original</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack
      class="h-12 w-12 rounded-lg bg-red-500 grayscale"
      testid="grayscale-tile"
      aria-label="Red tile in grayscale"
    />
    <p class="text-xs">grayscale</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 saturate-50" />
    <p class="text-xs">saturate-50</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 hue-rotate-90" />
    <p class="text-xs">hue-rotate-90</p>
  </vstack>
  <vstack class="items-center gap-1">
    <vstack class="h-12 w-12 rounded-lg bg-red-500 invert" />
    <p class="text-xs">invert</p>
  </vstack>
</hstack>
<zstack class="mt-2">
  <hstack class="gap-4">
    <circleshape fill="orange" width={64} height={64} />
    <circleshape fill="teal" width={64} height={64} />
    <circleshape fill="purple" width={64} height={64} />
  </hstack>
  <p
    class="rounded-xl bg-white/30 px-4 py-2 backdrop-blur-md"
    testid="frosted-glass"
  >
    Frosted with backdrop-blur-md
  </p>
</zstack>
<p class="mt-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
  Uppercase with Tailwind
</p>
```

### Tailwind native utilities

```svelte
<script lang="ts">
  import { theme } from "../../theme.ts";
</script>

<vstack
  class="gap-3 rounded-xl corner-squircle bg-neutral-100 p-4 dark:bg-neutral-900"
>
  <p class="text-neutral-800 dark:text-neutral-50">Native variants</p>
  <p class="ios:text-blue-600 android:text-green-600 web:text-red-600">
    Blue on iOS, green on Android
  </p>
  <p
    class="contrast-more:font-bold portrait:text-neutral-700 landscape:text-neutral-500 dark:portrait:text-neutral-300 dark:landscape:text-neutral-400"
  >
    Bold with Increase Contrast
  </p>
  <p class="label-color">Label color from platformColor</p>
  <hstack class="items-center gap-2">
    <button
      class="cursor-pointer rounded-full bg-brand-500 p-2 text-white elevation-md ripple-brand-500"
      onclick={() => {}}
    >
      <sn-icon name="sf:star.fill" size={16} label="favorite" />
    </button>
    <p color={theme.colorBrand600}>Brand color from the theme</p>
  </hstack>
  <vstack class="hairline rounded-lg p-3">
    <p class="text-sm text-neutral-600 dark:text-neutral-300">
      Hairline border
    </p>
  </vstack>
</vstack>
```

## Events

Every event that an element fires, with the elements that fire it and the type of its handler. Each element's entry describes when its events run.

| Event                     | Elements                                                                                           | Handler                                                                                       |
| ------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `ona11yaction`            | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<string>) => void`                                                        |
| `ona11yactivate`          | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `ona11yescape`            | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `ona11yfocusedchange`     | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<boolean>) => void`                                                       |
| `ona11ymagictap`          | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `onappear`                | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `onarrangementchange`     | [`primary`](#primary), [`secondary`](#secondary)                                                   | `(event: CustomEvent<{ zindex: number; axis: "horizontal" \| "vertical" \| null; }>) => void` |
| `onavailabilitychange`    | [`ios:scene-accessory`](#ios:scene-accessory)                                                      | `(event: CustomEvent<boolean>) => void`                                                       |
| `onblur`                  | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `oncancel`                | [`dialog`](#dialog)                                                                                | `EventHandler<Event, DialogElement>`                                                          |
| `onchange`                | [`form`](#form), [`textarea`](#textarea), [`select`](#select), [`sn-date-picker`](#sn-date-picker) | Differs by element; see its entry                                                             |
| `onclick`                 | Every element (see [modifiers](#modifiers)), [`sn-link`](#sn-link), [`button`](#button)            | Differs by element; see its entry                                                             |
| `onclose`                 | [`dialog`](#dialog)                                                                                | `EventHandler<Event, DialogElement>`                                                          |
| `oncompactcolumnchange`   | [`sn-split`](#sn-split)                                                                            | `(event: CustomEvent<SplitColumn>) => void`                                                   |
| `ondelete`                | [`sn-list`](#sn-list), [`sn-section`](#sn-section)                                                 | `(event: CustomEvent<Array<number>>) => void`                                                 |
| `ondisappear`             | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `ondragenter`             | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<DragEvent>`                                                                     |
| `ondragleave`             | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<DragEvent>`                                                                     |
| `ondragover`              | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<DragEvent>`                                                                     |
| `ondragstart`             | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<DragEvent>`                                                                     |
| `ondrop`                  | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<DragEvent>`                                                                     |
| `oneditingchange`         | [`sn-list`](#sn-list)                                                                              | `(event: CustomEvent<boolean>) => void`                                                       |
| `onenabledchange`         | [`ios:scene-accessory`](#ios:scene-accessory)                                                      | `(event: CustomEvent<boolean>) => void`                                                       |
| `onerror`                 | [`iframe`](#iframe)                                                                                | `EventHandler<ErrorEvent, FrameElement>`                                                      |
| `onexpandedchange`        | [`sn-section`](#sn-section)                                                                        | `(event: CustomEvent<boolean>) => void`                                                       |
| `onfocus`                 | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `oninput`                 | [`sn-search`](#sn-search), [`form`](#form), [`textarea`](#textarea), [`select`](#select)           | Differs by element; see its entry                                                             |
| `onintroend`              | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `oninvalid`               | [`textarea`](#textarea), [`select`](#select)                                                       | `EventHandler<Event, ControlElement>`                                                         |
| `onkeydown`               | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<KeyboardEvent>`                                                                 |
| `onload`                  | [`iframe`](#iframe)                                                                                | `EventHandler<Event, FrameElement>`                                                           |
| `onlongpress`             | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `onmagnify`               | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<MagnifyValue>) => void`                                                  |
| `onmove`                  | [`sn-list`](#sn-list), [`sn-section`](#sn-section)                                                 | `(event: CustomEvent<RowMove>) => void`                                                       |
| `onoutroend`              | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<null>) => void`                                                          |
| `onpathchange`            | [`sn-stack`](#sn-stack)                                                                            | `(event: CustomEvent<Array<string \| number>>) => void`                                       |
| `onplacementchange`       | [`ios:tab-accessory`](#ios:tab-accessory)                                                          | `(event: CustomEvent<"expanded" \| "inline">) => void`                                        |
| `onpointerdown`           | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<PointerEvent>`                                                                  |
| `onpointerenter`          | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<PointerEvent>`                                                                  |
| `onpointerleave`          | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<PointerEvent>`                                                                  |
| `onpointermove`           | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<PointerEvent>`                                                                  |
| `onpointerup`             | Every element (see [modifiers](#modifiers))                                                        | `EventHandler<PointerEvent>`                                                                  |
| `onpop`                   | [`sn-stack`](#sn-stack)                                                                            | `(event: CustomEvent<number>) => void`                                                        |
| `onpresentedchange`       | [`sn-search`](#sn-search), [`sn-inspector`](#sn-inspector)                                         | `(event: CustomEvent<boolean>) => void`                                                       |
| `onprimaryaction`         | [`sn-menu`](#sn-menu)                                                                              | `(event: CustomEvent<null>) => void`                                                          |
| `onrefresh`               | [`div`](#div), [`sn-list`](#sn-list)                                                               | `(event: CustomEvent<AbortSignal>) => Promise<unknown> \| void`                               |
| `onreservedregionschange` | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<Array<ReservedRegion>>) => void`                                         |
| `onreset`                 | [`form`](#form)                                                                                    | `EventHandler<Event, FormElement>`                                                            |
| `onresize`                | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<Size>) => void`                                                          |
| `onrotate`                | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<RotateValue>) => void`                                                   |
| `onscopechange`           | [`sn-search`](#sn-search)                                                                          | `(event: CustomEvent<string>) => void`                                                        |
| `onscroll`                | [`div`](#div), [`sn-list`](#sn-list)                                                               | `(event: CustomEvent<ScrollGeometry>) => void`                                                |
| `onscrollidchange`        | [`div`](#div), [`sn-list`](#sn-list)                                                               | `(event: CustomEvent<string \| number \| null>) => void`                                      |
| `onscrollphase`           | [`div`](#div), [`sn-list`](#sn-list)                                                               | `(event: CustomEvent<ScrollPhaseValue>) => void`                                              |
| `onscrollvisibility`      | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<{ visible: boolean; }>) => void`                                         |
| `onselectionchange`       | [`sn-tabs`](#sn-tabs), [`sn-list`](#sn-list), [`sn-table`](#sn-table), [`textarea`](#textarea)     | Differs by element; see its entry                                                             |
| `onsortchange`            | [`sn-table`](#sn-table)                                                                            | `(event: CustomEvent<TableSort>) => void`                                                     |
| `onsubmit`                | Every element (see [modifiers](#modifiers)), [`sn-search`](#sn-search), [`form`](#form)            | Differs by element; see its entry                                                             |
| `ontask`                  | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<AbortSignal>) => unknown`                                                |
| `ontipaction`             | Every element (see [modifiers](#modifiers))                                                        | `(event: CustomEvent<string>) => void`                                                        |
| `ontoggle`                | [`dialog`](#dialog), [`details`](#details)                                                         | Differs by element; see its entry                                                             |
| `ontokenschange`          | [`sn-search`](#sn-search)                                                                          | `(event: CustomEvent<Array<SearchToken>>) => void`                                            |
| `onvisibilitychange`      | [`sn-split`](#sn-split)                                                                            | `(event: CustomEvent<SplitVisibility>) => void`                                               |

## Value types

The attribute types above refer to these types from `src/elements.ts`.

### `AccessibilityTrait`

```ts
type AccessibilityTrait =
  | NativeTrait
  | "button"
  | "header"
  | "link"
  | "image"
  | "selected"
  | "modal"
  | "toggle"
  | "searchField";
```

### `AlignmentGuide`

Sets where an alignment falls on an element.

```ts
type AlignmentGuide = {
  /** The alignment to set: a custom name such as `--value`, or a built-in one such as `leading` or `firstTextBaseline`. */
  id: HorizontalAlignment | VerticalAlignment;
  /** Where the alignment falls on this element: an edge or the center, such as `leading`, `center`, or `lastTextBaseline`, or a number of points from its leading or top edge. */
  at:
    | number
    | "leading"
    | "center"
    | "trailing"
    | "top"
    | "bottom"
    | "firstTextBaseline"
    | "lastTextBaseline";
};
```

### `AnimationOptions`

An animation: a curve name, or an object that sets the curve and its timing. `true` uses the default curve, and `false` turns the animation off.

```ts
type AnimationOptions =
  | boolean
  | Curve
  | {
      /** The animation curve. */
      type?: Curve;
      /** The length of the animation in milliseconds. */
      duration?: number;
      /** The bounce of a spring curve, from -1 to 1. */
      bounce?: number;
      /** The stiffness of a spring, in SwiftUI's units, such as `170`. Give it with `damping` to set a spring by its physical properties instead of `duration` and `bounce`. */
      stiffness?: number;
      /** The damping of a spring, in SwiftUI's units, such as `15`. A higher value settles the spring sooner. Give it with `stiffness`. */
      damping?: number;
      /** The mass of a spring set with `stiffness` and `damping`. Defaults to 1. */
      mass?: number;
      /** The delay before the animation starts, in milliseconds. */
      delay?: number;
      /** The speed multiplier of the animation. */
      speed?: number;
      /** A number of times to repeat the animation, or `true` to repeat it forever. */
      repeat?: boolean | number;
      /** Whether the animation reverses on each repeat. */
      autoreverses?: boolean;
      /** The control points of a `timingCurve`, given as `[x1, y1, x2, y2]`, the same as a CSS `cubic-bezier`. Required with `type: "timingCurve"`. */
      curve?: [number, number, number, number];
    };
```

### `AriaBoolean`

```ts
type AriaBoolean = boolean | "true" | "false";
```

### `AriaRole`

```ts
type AriaRole =
  | "button"
  | "checkbox"
  | "heading"
  | "img"
  | "link"
  | "searchbox"
  | "slider"
  | "switch";
```

### `BarVisibility`

```ts
type BarVisibility = boolean | "automatic" | "visible" | "hidden";
```

### `BlendMode`

```ts
type BlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "soft-light"
  | "hard-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity"
  | "plus-lighter"
  | "plus-darker";
```

### `BoxShadowLayer`

One layer of a `boxshadow`. Lengths are in points.

```ts
type BoxShadowLayer = {
  /** The color of the layer. Defaults to the foreground color. */
  color?: Color;
  /** The horizontal offset. */
  x?: number;
  /** The vertical offset. */
  y?: number;
  /** The CSS blur radius, which is twice the standard deviation of the blur. */
  blur?: number;
  /** How far the shape grows before it's blurred. A negative spread shrinks it. */
  spread?: number;
  /** Draws the layer inside the shape instead of outside it. */
  inset?: boolean;
};
```

### `ButtonFeedback`

```ts
type ButtonFeedback = Omit<Modifiers, "pressed" | "hovered">;
```

### `CheckControlElement`

A checkbox or radio button as an event's `currentTarget`.

```ts
type CheckControlElement = ControlElement & {
  /** The control's `value`, which defaults to `on`. */
  readonly value: string;
  /** Whether the control is checked. */
  readonly checked: boolean;
};
```

### `ClipShape`

```ts
type ClipShape =
  | "rectangle"
  | "circle"
  | "capsule"
  | "ellipse"
  | number
  | {
      /** The radius in points of the top leading corner. */
      topLeading?: number;
      /** The radius in points of the top trailing corner. */
      topTrailing?: number;
      /** The radius in points of the bottom leading corner. */
      bottomLeading?: number;
      /** The radius in points of the bottom trailing corner. */
      bottomTrailing?: number;
    }
  | {
      /** SVG path data for the shape. */
      d: string;
      /** The SVG `viewBox` that the path scales to fit. */
      viewBox?: string;
    };
```

### `Color`

A color: a SwiftUI or UIKit system color name, a CSS named color, `transparent`, a hex color, or a CSS color function.

```ts
type Color =
  | NamedColor
  | SystemColor
  | CSSColorName
  | `#${string}`
  | `rgb(${string})`
  | `rgba(${string})`
  | `hsl(${string})`
  | `hsla(${string})`
  | `hwb(${string})`
  | `lab(${string})`
  | `lch(${string})`
  | `oklab(${string})`
  | `oklch(${string})`
  | `color(${string})`
  | `light-dark(${string})`;
```

### `ColumnWidth`

```ts
type ColumnWidth = number | { min?: number; ideal?: number; max?: number };
```

### `ContainerAxes`

```ts
type ContainerAxes = "horizontal" | "vertical" | "both";
```

### `ControlElement`

A form control as an event's `currentTarget`.

```ts
type ControlElement = EventElement & {
  /** The control's `name`. */
  readonly name: string;
  /** The control's `type`, such as `text` or `checkbox`. */
  readonly type: string;
  /** Whether the control is turned off. */
  readonly disabled: boolean;
  /** Whether the control needs a value. */
  readonly required: boolean;
  /** The `form` the control is in, which is `null` when there is none. */
  readonly form: FormElement | null;
  /** Which of its constraints the control's value fails. */
  readonly validity: ValidityState;
  /** The message of the last `oninvalid`, which is an empty string if there is none. */
  readonly validationMessage: string;
  /** The files picked in a file input, which is `null` for every other kind of control. */
  readonly files: FileList | null;
  /** Returns whether the control's value passes its constraints. */
  checkValidity(): boolean;
};
```

### `CSSColorName`

A CSS named color. Where a CSS name is also a SwiftUI color name, such as `red` or `gray`, it means the SwiftUI color.

```ts
type CSSColorName =
  | "aliceblue"
  | "antiquewhite"
  | "aqua"
  | "aquamarine"
  | "azure"
  | "beige"
  | "bisque"
  | "black"
  | "blanchedalmond"
  | "blue"
  | "blueviolet"
  | "brown"
  | "burlywood"
  | "cadetblue"
  | "chartreuse"
  | "chocolate"
  | "coral"
  | "cornflowerblue"
  | "cornsilk"
  | "crimson"
  | "cyan"
  | "darkblue"
  | "darkcyan"
  | "darkgoldenrod"
  | "darkgray"
  | "darkgreen"
  | "darkgrey"
  | "darkkhaki"
  | "darkmagenta"
  | "darkolivegreen"
  | "darkorange"
  | "darkorchid"
  | "darkred"
  | "darksalmon"
  | "darkseagreen"
  | "darkslateblue"
  | "darkslategray"
  | "darkslategrey"
  | "darkturquoise"
  | "darkviolet"
  | "deeppink"
  | "deepskyblue"
  | "dimgray"
  | "dimgrey"
  | "dodgerblue"
  | "firebrick"
  | "floralwhite"
  | "forestgreen"
  | "fuchsia"
  | "gainsboro"
  | "ghostwhite"
  | "gold"
  | "goldenrod"
  | "gray"
  | "green"
  | "greenyellow"
  | "grey"
  | "honeydew"
  | "hotpink"
  | "indianred"
  | "indigo"
  | "ivory"
  | "khaki"
  | "lavender"
  | "lavenderblush"
  | "lawngreen"
  | "lemonchiffon"
  | "lightblue"
  | "lightcoral"
  | "lightcyan"
  | "lightgoldenrodyellow"
  | "lightgray"
  | "lightgreen"
  | "lightgrey"
  | "lightpink"
  | "lightsalmon"
  | "lightseagreen"
  | "lightskyblue"
  | "lightslategray"
  | "lightslategrey"
  | "lightsteelblue"
  | "lightyellow"
  | "lime"
  | "limegreen"
  | "linen"
  | "magenta"
  | "maroon"
  | "mediumaquamarine"
  | "mediumblue"
  | "mediumorchid"
  | "mediumpurple"
  | "mediumseagreen"
  | "mediumslateblue"
  | "mediumspringgreen"
  | "mediumturquoise"
  | "mediumvioletred"
  | "midnightblue"
  | "mintcream"
  | "mistyrose"
  | "moccasin"
  | "navajowhite"
  | "navy"
  | "oldlace"
  | "olive"
  | "olivedrab"
  | "orange"
  | "orangered"
  | "orchid"
  | "palegoldenrod"
  | "palegreen"
  | "paleturquoise"
  | "palevioletred"
  | "papayawhip"
  | "peachpuff"
  | "peru"
  | "pink"
  | "plum"
  | "powderblue"
  | "purple"
  | "rebeccapurple"
  | "red"
  | "rosybrown"
  | "royalblue"
  | "saddlebrown"
  | "salmon"
  | "sandybrown"
  | "seagreen"
  | "seashell"
  | "sienna"
  | "silver"
  | "skyblue"
  | "slateblue"
  | "slategray"
  | "slategrey"
  | "snow"
  | "springgreen"
  | "steelblue"
  | "tan"
  | "teal"
  | "thistle"
  | "tomato"
  | "turquoise"
  | "violet"
  | "wheat"
  | "white"
  | "whitesmoke"
  | "yellow"
  | "yellowgreen";
```

### `Curve`

```ts
type Curve =
  | "default"
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "spring"
  | "bouncy"
  | "snappy"
  | "interactiveSpring"
  | "timingCurve";
```

### `CustomAlignment`

The name of a custom alignment, which starts with two dashes, such as `--value`. Set it as a stack's `alignment`, and the children line up where their `alignmentguide` puts it. A child without a guide lines up its leading or top edge. An app can use up to 16 custom names.

```ts
type CustomAlignment = `--${string}`;
```

### `DetailHandler`

A handler for a native event receives a `CustomEvent` whose `detail` holds the event's value, such as the new selection, and whose `currentTarget` is the element the handler is on (events such as `onlongpress` or a `sn-` element's `onchange` don't bubble).

```ts
type DetailHandler<Detail = null, Result = void> = (
  event: CustomEvent<Detail> & {
    readonly currentTarget: EventElement;
    readonly target: EventElement;
  },
) => Result;
```

### `DetailsElement`

A `details` as an event's `currentTarget`.

```ts
type DetailsElement = EventElement & {
  /** Whether the details are expanded. */
  readonly open: boolean;
};
```

### `Detent`

A height a presentation can rest at: `medium`, `large`, `{ fraction }` for a fraction of the screen such as `{ fraction: 0.25 }`, or `{ points }` for a fixed height such as `{ points: 300 }`. _iOS-specific._

```ts
type Detent =
  | "medium"
  | "large"
  | {
      /** The height as a fraction of the screen, from 0 to 1. */
      fraction: number;
    }
  | {
      /** The height in points. */
      points: number;
    };
```

### `DialogElement`

A `dialog` as an event's `currentTarget`.

```ts
type DialogElement = EventElement & {
  /** Whether the dialog is presented. */
  readonly open: boolean;
  /** Returns the value passed to the last `close()` call, or an empty string. */
  readonly returnValue: string;
};
```

### `DynamicTypeSize`

```ts
type DynamicTypeSize =
  | "xSmall"
  | "small"
  | "medium"
  | "large"
  | "xLarge"
  | "xxLarge"
  | "xxxLarge"
  | "accessibility1"
  | "accessibility2"
  | "accessibility3"
  | "accessibility4"
  | "accessibility5";
```

### `Edge`

```ts
type Edge = "top" | "bottom" | "leading" | "trailing";
```

### `EdgeSet`

```ts
type EdgeSet = Edge | "all" | "horizontal" | "vertical";
```

### `EventElement`

The element a DOM event runs on, as the event's `target` and `currentTarget`, which has the properties of the DOM element that Svelte Native keeps.

```ts
type EventElement = {
  /** The element's name in capital letters, such as `INPUT`. */
  readonly tagName: string;
  /** The element's name, such as `input`. */
  readonly localName: string;
  /** The element's `id`, which is an empty string when the element has none. */
  readonly id: string;
  /** The element around this one, which is `null` when this one is at the top. */
  readonly parentElement: EventElement | null;
  /** Returns the attribute's value as a string, or `null` when the element has no attribute with that name. */
  getAttribute(name: string): string | null;
  /** Returns whether the element has the attribute. */
  hasAttribute(name: string): boolean;
  /** Returns whether `other` is this element or an element inside it. */
  contains(other: EventElement | null): boolean;
  /** Adds a listener for events of this type on the element. */
  addEventListener(
    type: string,
    listener: (event: Event) => void,
    options?: boolean | AddEventListenerOptions,
  ): void;
  /** Removes a listener that `addEventListener` added. */
  removeEventListener(
    type: string,
    listener: (event: Event) => void,
    options?: boolean | EventListenerOptions,
  ): void;
  /** Sends the event to the listeners on the element and on the elements around it, then returns `false` when a listener called `preventDefault()`. */
  dispatchEvent(event: Event): boolean;
  /** Sends a click to the element as if the user tapped it: a link follows its `href`, a checkbox toggles, a radio checks itself and unchecks the rest of its group, and a submit or reset button submits or resets its form, with `input` and `change` firing after a checkbox or radio changes. A click listener that calls `preventDefault()` cancels all of these, and a disabled control ignores the click. */
  click(): void;
  /** Returns the element's frame in window coordinates, or, for a span inside a `p`, the span's bounds from the latest tap or hover on it. */
  getBoundingClientRect(): DOMRect;
  /** Returns one frame per line for a span inside a `p`, in window coordinates, so a span that wraps onto two lines gets two. On any other element, it returns a list with the element's one frame. */
  getClientRects(): ArrayLike<DOMRect>;
};
```

### `EventHandler`

A handler on an HTML element, which receives a DOM event whose `currentTarget` is the element the handler is on and whose `target` is the element where the event started. Click, input, change, submit, reset, focusin, and focusout events bubble to the elements around it.

```ts
type EventHandler<E extends Event = Event, Target = EventElement> = (
  event: E & { readonly currentTarget: Target; readonly target: EventElement },
) => void;
```

### `FieldVariant`

```ts
type FieldVariant = "automatic" | "plain" | "roundedBorder";
```

### `FileControlElement`

A file input as an event's `currentTarget`.

```ts
type FileControlElement = ControlElement & {
  /** The picked files, as `File` objects that read their bytes only when you call `text()`, `arrayBuffer()`, `bytes()`, or `stream()`. */
  readonly files: FileList;
  /** The first file's name after `C:\\fakepath\\`, as browsers report it, or an empty string when there is no file. */
  readonly value: string;
  /** Opens the picker, as tapping the input does. */
  showPicker(): void;
};
```

### `Font`

An Apple text style, which scales with Dynamic Type. _iOS-specific._

```ts
type Font =
  | "largeTitle"
  | "title"
  | "title2"
  | "title3"
  | "headline"
  | "subheadline"
  | "body"
  | "callout"
  | "footnote"
  | "caption"
  | "caption2";
```

### `FormElement`

A `form` as an event's `currentTarget`.

```ts
type FormElement = EventElement & {
  /** `namedItem` finds one of the controls inside the form by its `name` or `id`. */
  readonly elements: ReadonlyArray<
    ControlElement & {
      readonly value: string | number;
      readonly checked: boolean;
    }
  > & {
    namedItem(
      name: string,
    ):
      | (ControlElement & {
          readonly value: string | number;
          readonly checked: boolean;
        })
      | (ReadonlyArray<ControlElement> & { readonly value: string })
      | null;
  };
} & HTMLFormElement;
```

### `FrameElement`

An `iframe` as an event's `currentTarget`.

```ts
type FrameElement = EventElement & {
  /** The `src` attribute. */
  readonly src: string;
  /** The `title` and `URL` of the page that loaded last, which is `null` before one loads. */
  readonly contentDocument: {
    readonly title: string;
    readonly URL: string;
  } | null;
};
```

### `GesturePhase`

```ts
type GesturePhase = "changed" | "ended";
```

### `GradientStop`

```ts
type GradientStop =
  | Color
  | {
      /** The color of the stop. */
      color: Color;
      /** The position of the stop along the gradient, from 0 to 1. */
      location: number;
    };
```

### `GridItem`

```ts
type GridItem =
  | (GridItemOptions & {
      /** A column or row of this fixed width in points. */
      fixed: number;
    })
  | (GridItemOptions & {
      /** As many columns or rows of at least this width in points as fit. */
      adaptive: number;
      /** The maximum width in points. */
      max?: number;
    })
  | (GridItemOptions & {
      /** The minimum width in points. */
      min?: number;
      /** The maximum width in points. */
      max?: number;
    });
```

### `GridItemOptions`

```ts
type GridItemOptions = {
  /** The space in points between this column or row and the next one. */
  spacing?: number;
  /** The alignment of the content inside the column or row. */
  alignment?: LayerAlignment;
};
```

### `HorizontalAlignment`

```ts
type HorizontalAlignment =
  | "leading"
  | "center"
  | "trailing"
  | "listRowSeparatorLeading"
  | "listRowSeparatorTrailing"
  | CustomAlignment;
```

### `ImageElement`

An `img` as an event's `currentTarget`.

```ts
type ImageElement = EventElement & {
  /** The `src` attribute. */
  readonly src: string;
  /** The `alt` attribute. */
  readonly alt: string;
};
```

### `Inset`

```ts
type Inset = number | boolean;
```

### `Insets`

```ts
type Insets =
  | Inset
  | {
      /** The inset of the top edge, in points. */
      top?: Inset;
      /** The inset of the leading edge, in points. */
      leading?: Inset;
      /** The inset of the bottom edge, in points. */
      bottom?: Inset;
      /** The inset of the trailing edge, in points. */
      trailing?: Inset;
      /** The inset of the leading and trailing edges, in points. A shorthand for `leading` and `trailing`. */
      horizontal?: Inset;
      /** The inset of the top and bottom edges, in points. A shorthand for `top` and `bottom`. */
      vertical?: Inset;
    };
```

### `Keyframe`

One keyframe of a track: the `value` to reach, how many milliseconds it takes (`duration`), and its `curve`. `cubic`, the default, moves smoothly through the keyframes, `linear` moves at a constant speed, `spring` springs toward the value, and `move` jumps to it.

```ts
type Keyframe = {
  value: number;
  duration: number;
  curve?: "linear" | "cubic" | "spring" | "move";
};
```

### `KeyName`

```ts
type KeyName =
  | "return"
  | "escape"
  | "delete"
  | "deleteforward"
  | "tab"
  | "space"
  | "up"
  | "down"
  | "left"
  | "right"
  | "home"
  | "end"
  | "pageup"
  | "pagedown"
  | "clear"
  | (string & {});
```

### `LayerAlignment`

```ts
type LayerAlignment =
  | "center"
  | "top"
  | "bottom"
  | "leading"
  | "trailing"
  | "topLeading"
  | "topTrailing"
  | "bottomLeading"
  | "bottomTrailing"
  | "leadingFirstTextBaseline"
  | "centerFirstTextBaseline"
  | "trailingFirstTextBaseline"
  | "leadingLastTextBaseline"
  | "centerLastTextBaseline"
  | "trailingLastTextBaseline"
  | CustomAlignment;
```

### `Length`

```ts
type Length = number | "infinity";
```

### `MagnifyValue`

The payload of `onmagnify`: the pinch's phase, its magnification, and its velocity.

```ts
type MagnifyValue = {
  /** `changed` while the pinch continues, and `ended` when the fingers lift. */
  phase: GesturePhase;
  /** The scale of the pinch relative to its start. */
  magnification: number;
  /** The rate of change of the magnification per second. */
  velocity: number;
};
```

### `Margin`

```ts
type Margin =
  | MarginEdge
  | {
      /** The margin of the top edge, in points, or `"auto"`. */
      top?: MarginEdge;
      /** The margin of the leading edge, in points, or `"auto"`. */
      leading?: MarginEdge;
      /** The margin of the bottom edge, in points, or `"auto"`. */
      bottom?: MarginEdge;
      /** The margin of the trailing edge, in points, or `"auto"`. */
      trailing?: MarginEdge;
      /** The margin of the leading and trailing edges, in points, or `"auto"`. A shorthand for `leading` and `trailing`. */
      horizontal?: MarginEdge;
      /** The margin of the top and bottom edges, in points, or `"auto"`. A shorthand for `top` and `bottom`. */
      vertical?: MarginEdge;
    };
```

### `MarginEdge`

```ts
type MarginEdge = number | "auto";
```

### `NamedColor`

```ts
type NamedColor =
  | "primary"
  | "secondary"
  | "accent"
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "mint"
  | "teal"
  | "cyan"
  | "blue"
  | "indigo"
  | "purple"
  | "pink"
  | "brown"
  | "gray"
  | "white"
  | "black"
  | "clear"
  | "transparent";
```

### `NativeTrait`

```ts
type NativeTrait =
  | "staticText"
  | "summaryElement"
  | "updatesFrequently"
  | "playsSound"
  | "startsMediaSession"
  | "keyboardKey"
  | "allowsDirectInteraction"
  | "causesPageTurn";
```

### `NavigationTransition`

```ts
type NavigationTransition = {
  /** The `matchedtransitionsource` ID of the element to zoom from. */
  zoom: string | number;
};
```

### `NumberControlElement`

A number field or slider as an event's `currentTarget`.

```ts
type NumberControlElement = ControlElement & {
  /** The number as text, which is an empty string if there is none. */
  readonly value: string;
  /** The number, which is `NaN` when the field is empty. */
  readonly valueAsNumber: number;
};
```

### `NumberFormat`

```ts
type NumberFormat = Pick<
  Intl.NumberFormatOptions,
  "currency" | "minimumFractionDigits" | "maximumFractionDigits"
> & { style?: "decimal" | "percent" | "currency" };
```

### `PhaseStep`

One step of `phases`: the effects at that step, and the `animation` curve that leads into it.

```ts
type PhaseStep = SequenceEffects & { animation?: AnimationOptions };
```

### `Pinned`

```ts
type Pinned = "headers" | "footers" | "both";
```

### `Point`

```ts
type Point = { x?: number; y?: number };
```

### `RedactionReason`

```ts
type RedactionReason = "placeholder" | "privacy" | "invalidated";
```

### `RotateValue`

The payload of `onrotate`: the rotation's phase, its angle, and its velocity.

```ts
type RotateValue = {
  /** `changed` while the rotation continues, and `ended` when the fingers lift. */
  phase: GesturePhase;
  /** The angle of the rotation in degrees since it started. */
  degrees: number;
  /** The rate of rotation in degrees per second. */
  velocity: number;
};
```

### `RowMove`

The rows that moved in an `onmove` call: the positions they came from, and the position they moved to.

```ts
type RowMove = {
  /** The positions of the rows that moved, counted before the move. */
  from: Array<number>;
  /** The position the rows moved to, counted before the move. */
  to: number;
};
```

### `SafeAreaIgnoring`

```ts
type SafeAreaIgnoring =
  | boolean
  | "container"
  | "keyboard"
  | EdgeSet
  | Array<EdgeSet>
  | {
      /** The safe area regions to extend under: `all`, `container`, or `keyboard`. */
      regions?: "all" | "container" | "keyboard";
      /** The edges to extend under, as an edge, an array of edges, `all`, `horizontal`, or `vertical`. */
      edges?: EdgeSet | Array<EdgeSet>;
    };
```

### `ScrollGeometry`

The scroll position and sizes that `onscroll` receives, in points.

```ts
type ScrollGeometry = {
  /** The horizontal scroll offset from the leading edge. */
  x: number;
  /** The vertical scroll offset from the top edge. */
  y: number;
  /** The width of the visible area. */
  width: number;
  /** The height of the visible area. */
  height: number;
  /** The width of the scrollable content. */
  contentWidth: number;
  /** The height of the scrollable content. */
  contentHeight: number;
};
```

### `ScrollPhaseValue`

The payload of `onscrollphase`: the scroll phase the content is in now.

```ts
type ScrollPhaseValue = {
  /** The phase: `idle`, `tracking`, `interacting`, `decelerating`, or `animating`. */
  phase: "idle" | "tracking" | "interacting" | "decelerating" | "animating";
};
```

### `ScrollRange`

```ts
type ScrollRange = [number, number] | [number, number, number];
```

### `SearchScope`

A scope button for an `sn-search` field: a string, or an object with a `value` and an optional `title`.

```ts
type SearchScope =
  | string
  | {
      /** The value that `scope` and `onscopechange` use for this scope. */
      value: string;
      /** The text shown on the scope button. Defaults to `value`. */
      title?: string;
    };
```

### `SearchToken`

A token in an `sn-search` field: a plain string, or an object with a `label`, and optionally an `id` and `symbol`.

```ts
type SearchToken =
  | string
  | {
      /** A unique identifier for the token. */
      id?: string | number;
      /** The text shown on the token. */
      label: string;
      /** The icon shown on the token, as an icon name such as `sf:tag` or `lucide:tag`. @platform ios */
      icon?: IconName;
    };
```

### `SelectElement`

A `select` as an event's `currentTarget`.

```ts
type SelectElement = ControlElement & {
  /** The `value` of the selected option, or of the first one when `multiple` is set, or an empty string. */
  readonly value: string | number;
  /** The selected options in order. */
  readonly selectedOptions: ReadonlyArray<{ readonly value: string | number }>;
};
```

### `SensoryFeedback`

```ts
type SensoryFeedback =
  | "success"
  | "warning"
  | "error"
  | "selection"
  | "increase"
  | "decrease"
  | "start"
  | "stop"
  | "alignment"
  | "levelChange"
  | "impact"
  | {
      /** The weight of the impact: `light`, `medium`, or `heavy`. */
      weight?: "light" | "medium" | "heavy";
      /** How rigid the impact feels: `rigid`, `solid`, or `soft`. */
      flexibility?: "rigid" | "solid" | "soft";
      /** The strength of the impact, from 0 to 1. */
      intensity?: number;
    };
```

### `SequenceEffects`

The effects that `phases` and `keyframes` animate. They apply on top of the element's own modifiers.

```ts
type SequenceEffects = {
  /** The opacity, from 0 to 1. Defaults to 1. */
  opacity?: number;
  /** The scale around the element's center. Defaults to 1. */
  scale?: number;
  /** The blur radius in points. Defaults to 0. */
  blur?: number;
  /** The rotation in degrees. Defaults to 0. */
  rotation?: number;
  /** The horizontal offset in points. Defaults to 0. */
  x?: number;
  /** The vertical offset in points. Defaults to 0. */
  y?: number;
  /** The brightness change, from -1 to 1. Defaults to 0. */
  brightness?: number;
};
```

### `ShaderArgument`

```ts
type ShaderArgument =
  | number
  | [number, number]
  | [number, number, number]
  | [number, number, number, number]
  | "time"
  | "bounds"
  | { color: Color }
  | { floats: Array<number> };
```

### `ShapeStyle`

A fill or foreground style: a color, a hierarchical style, a material, a color's gradient, or a gradient object.

```ts
type ShapeStyle =
  | Color
  | `${Color}.gradient`
  | "tertiary"
  | "quaternary"
  | "quinary"
  | "ultraThinMaterial"
  | "thinMaterial"
  | "regularMaterial"
  | "thickMaterial"
  | "ultraThickMaterial"
  | "bar"
  | {
      /** The stops of a linear gradient, from `start` to `end`. */
      linear: Array<GradientStop>;
      /** The point where the gradient starts, such as `topLeading`. */
      start?: UnitPointName;
      /** The point where the gradient ends, such as `bottomTrailing`. */
      end?: UnitPointName;
    }
  | {
      /** The stops of a radial gradient, which grows outward from `center`. */
      radial: Array<GradientStop>;
      /** The point the gradient is centered on, such as `center`. */
      center?: UnitPointName;
      /** The radius in points where the gradient starts. */
      startRadius?: number;
      /** The radius in points where the gradient ends. Required, because SwiftUI's radial gradients don't scale to the frame. */
      endRadius: number;
    }
  | {
      /** The stops of an angular gradient, which sweeps around `center`. */
      angular: Array<GradientStop>;
      /** The point the gradient sweeps around, such as `center`. */
      center?: UnitPointName;
      /** The angle in degrees where the sweep starts. */
      startAngle?: number;
      /** The angle in degrees where the sweep ends. */
      endAngle?: number;
    }
  | {
      /** The colors of a mesh gradient's points, row by row from the top-leading corner. SwiftUI blends the colors between neighboring points across the shape. */
      mesh: Array<Color>;
      /** The number of points in each row. At least 2. */
      width: number;
      /** The number of rows. Defaults to the number of colors divided by `width`. */
      height?: number;
      /** The position of each point as `[x, y]`, where `[0, 0]` is the top-leading corner and `[1, 1]` is the bottom-trailing corner, row by row. Defaults to an even grid. Move the inner points to bend the colors. */
      points?: Array<[number, number]>;
      /** The color outside the mesh. Moved edge points leave gaps, and this color shows through them. Defaults to `clear`. */
      background?: Color;
      /** Whether colors blend between the points with cubic interpolation, which hides the seams between the grid's cells. Defaults to `true`. With `false`, they blend linearly. */
      smooth?: boolean;
    };
```

### `Size`

A width and height in points.

```ts
type Size = {
  /** The width in points. */
  width: number;
  /** The height in points. */
  height: number;
};
```

### `SplitColumn`

```ts
type SplitColumn = "sidebar" | "content" | "detail";
```

### `SplitVisibility`

```ts
type SplitVisibility = "automatic" | "all" | "doubleColumn" | "detailOnly";
```

### `SVGLength`

```ts
type SVGLength = SVGNumber | `${number}px` | `${number}em`;
```

### `SVGNumber`

```ts
type SVGNumber = number | `${number}`;
```

### `SVGPaint`

SVG paint: a color, `currentColor` for the element's foreground color, or `none`.

```ts
type SVGPaint = Color | "none" | "currentColor";
```

### `SymbolVariant`

```ts
type SymbolVariant = "fill" | "slash" | "circle" | "square" | "rectangle";
```

### `SystemColor`

A system color, named as in UIKit, that adapts to light and dark mode and to Increase Contrast. _iOS-specific._

```ts
type SystemColor =
  | "systemBackground"
  | "secondarySystemBackground"
  | "tertiarySystemBackground"
  | "systemGroupedBackground"
  | "secondarySystemGroupedBackground"
  | "tertiarySystemGroupedBackground"
  | "label"
  | "secondaryLabel"
  | "tertiaryLabel"
  | "quaternaryLabel"
  | "placeholderText"
  | "separator"
  | "opaqueSeparator"
  | "link"
  | "systemFill"
  | "secondarySystemFill"
  | "tertiarySystemFill"
  | "quaternarySystemFill"
  | "systemGray"
  | "systemGray2"
  | "systemGray3"
  | "systemGray4"
  | "systemGray5"
  | "systemGray6";
```

### `TableSort`

The column an `sn-table` is sorted by: the column's `id`, or its position when it has none, and the direction.

```ts
type TableSort = {
  /** The column's `id`, or its position counting from 0. */
  column: string | number;
  /** `forward` for ascending order, or `reverse` for descending. */
  order: "forward" | "reverse";
};
```

### `TextControlElement`

A text field or `textarea` as an event's `currentTarget`.

```ts
type TextControlElement = ControlElement & {
  /** The text in the field. */
  readonly value: string;
  /** The position where the selection starts, which is `null` for a password field. */
  readonly selectionStart: number | null;
  /** The position where the selection ends, which is `null` for a password field. */
  readonly selectionEnd: number | null;
};
```

### `TextRange`

A range of text in a field, as `start` and `end` offsets into its value, counted the way JavaScript string indices count. When they're equal, the range is the insertion point.

```ts
type TextRange = {
  /** The offset where the range starts. */
  start: number;
  /** The offset where the range ends, after the last selected character. */
  end: number;
};
```

### `Tip`

A TipKit tip that `ios:tip` and `popovertip` show.

```ts
type Tip = {
  /** Identifies the tip. TipKit remembers by this `id` that the user closed the tip, and doesn't show it again. */
  id: string;
  /** The title of the tip. */
  title: string;
  /** A sentence or two under the title. */
  message?: string;
  /** The icon shown beside the tip, as an icon name such as `sf:star`. */
  icon?: IconName;
  /** Buttons at the bottom of the tip. Each one runs `ontipaction` with its `id`, or with its `title` when it has no `id`. */
  actions?: Array<{ id?: string; title: string }>;
  /** The edge the tip's arrow points from: `top`, `bottom`, `leading`, or `trailing`. A `popovertip` points from the top by default, and an `ios:tip` shows an arrow only when `edge` is set. */
  edge?: "top" | "bottom" | "leading" | "trailing";
  /** Set to `true` once the user does what the tip suggests. TipKit then hides the tip for good. */
  invalidated?: boolean;
};
```

### `ToolbarPlacement`

```ts
type ToolbarPlacement =
  | "leading"
  | "trailing"
  | "bottom"
  | "principal"
  | "status"
  | "keyboard"
  | "navigation"
  | "primaryAction"
  | "secondaryAction"
  | "confirmationAction"
  | "cancellationAction"
  | "destructiveAction"
  | "automatic";
```

### `Transition`

A transition: one part, or an array of parts that play together.

```ts
type Transition = TransitionPart | Array<TransitionPart>;
```

### `TransitionPart`

One part of a transition: a name, or a move or push from an edge.

```ts
type TransitionPart =
  | "opacity"
  | "scale"
  | "slide"
  | "blur"
  | "move"
  | "push"
  | {
      /** Moves the element in from this edge and out toward it. */
      move: Edge;
    }
  | {
      /** Pushes the element in from this edge, and out toward the opposite edge. */
      push: Edge;
    }
  | {
      /** Grows the element in from this size and shrinks it back out to it, where `1` is its full size, such as `0.95` for a subtle zoom. */
      scale: number;
    };
```

### `UnitPointName`

```ts
type UnitPointName =
  | "center"
  | "top"
  | "bottom"
  | "leading"
  | "trailing"
  | "topLeading"
  | "topTrailing"
  | "bottomLeading"
  | "bottomTrailing";
```

### `ValueControlElement`

A date, time, or color picker as an event's `currentTarget`.

```ts
type ValueControlElement<Value> = ControlElement & {
  /** The picked value. */
  readonly value: Value;
};
```

### `VerticalAlignment`

```ts
type VerticalAlignment =
  | "top"
  | "center"
  | "bottom"
  | "firstTextBaseline"
  | "lastTextBaseline"
  | CustomAlignment;
```

### `Weight`

```ts
type Weight =
  | "ultraLight"
  | "thin"
  | "light"
  | "regular"
  | "medium"
  | "semibold"
  | "bold"
  | "heavy"
  | "black";
```
