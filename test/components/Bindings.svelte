<script lang="ts">
  import type { SearchToken } from "@sveltenative/core";

  let name = $state("");
  let short = $state("");
  let isOn = $state(false);
  let flavor = $state("vanilla");
  let volume = $state(0.5);
  let count = $state(1);
  let date = $state("1970-01-01");
  let tab = $state("home");
  let isSheetPresented = $state(false);
  let isAlertPresented = $state(false);
  let submitted = $state(0);
  let changes = $state(0);
  let isExpanded = $state(false);
  let password = $state("");
  let notes = $state("");
  let price = $state<number | null>(4.5);
  let toppings = $state<Array<string | number>>(["cheese"]);
  let days = $state<Array<string>>([]);
  let color = $state<`#${string}`>("#FF0000");
  let isCoverPresented = $state(false);
  let isPopoverPresented = $state(false);
  let isGuardedPresented = $state(false);
  let isInspectorPresented = $state(false);
  let isDialogPresented = $state(false);
  let visibility = $state<"all" | "doubleColumn" | "detailOnly" | "automatic">(
    "all",
  );
  let column = $state<"sidebar" | "content" | "detail">("sidebar");
  let query = $state("");
  let isSearching = $state(false);
  let tokens = $state<Array<SearchToken>>([{ id: 1, label: "Fruit" }]);
  let scope = $state("all");
  let searches = $state(0);
  let isNameFocused = $state(false);
  let echoed = $state("");
  let picked = $state<string | number | Date | null>(null);
  let isAccessoryEnabled = $state(true);
  let isAccessoryAvailable = $state(false);
  let isTotalFocused = $state(false);
  let notesSelection = $state({ start: 0, end: 0 });
</script>

<input
  testid="name"
  bind:value={name}
  bind:focused={isNameFocused}
  oninput={() => (echoed = name)}
  onsubmit={() => submitted++}
/>
<button testid="blur" onclick={() => (isNameFocused = false)}>Done</button>
<input
  testid="short"
  bind:value={() => short, (next) => (short = next.slice(0, 3))}
/>
<input type="password" testid="password" bind:value={password} />
<textarea testid="notes" bind:value={notes} bind:selection={notesSelection}
></textarea>
<button
  testid="select-notes"
  onclick={() => (notesSelection = { start: 0, end: 2 })}>Select</button
>
<input type="number" testid="price" bind:value={price} />
<label>
  Toppings
  <select multiple testid="toppings" bind:value={toppings}>
    <option value="cheese">Cheese</option>
    <option value="olives">Olives</option>
  </select>
</label>
<sn-date-picker testid="days" multiple bind:value={days}>Days</sn-date-picker>
<label>
  Color
  <input type="color" testid="color" bind:value={color} />
</label>
<label
  ><input
    type="checkbox"
    testid="on"
    bind:checked={isOn}
    onchange={() => changes++}
  />Wi-Fi</label
>
<select testid="flavor" bind:value={flavor}>
  <option value="vanilla">Vanilla</option>
  <option value="mint">Mint</option>
</select>
<input type="range" testid="volume" bind:value={volume} />
<label>
  Count
  <input type="number" testid="count" bind:value={count} min={0} max={3} />
</label>
<input type="date" testid="date" bind:value={date} />
<sn-split testid="split" bind:visibility bind:compactcolumn={column}>
  <sn-screen title="Sidebar" />
  <sn-screen title="Content" />
  <sn-screen title="Detail" />
</sn-split>
<div class="flex flex-col items-center gap-0.5 w-fit">
  <sn-search
    bind:value={query}
    bind:presented={isSearching}
    bind:tokens
    bind:scope
    scopes={["all", { value: "recent", title: "Recent" }]}
    onsubmit={() => searches++}
  >
    <p ios:completion="Apple">Apple</p>
  </sn-search>
</div>
<sn-tabs testid="tabs" bind:selection={tab}>
  <sn-tab title="Home" value="home"><p>Home</p></sn-tab>
  <sn-tab title="Settings" value="settings"><p>Settings</p></sn-tab>
</sn-tabs>
<button
  testid="open"
  onclick={() => {
    isSheetPresented = true;
    isAlertPresented = true;
    isCoverPresented = true;
    isPopoverPresented = true;
    isInspectorPresented = true;
    isDialogPresented = true;
    isGuardedPresented = true;
  }}>Open</button
>
<details testid="more" bind:open={isExpanded}>
  <summary>More</summary>
  <p>Details</p>
</details>
<dialog
  testid="sheet"
  bind:open={isSheetPresented}
  oncancel={(event) => event.preventDefault()}
>
  <p>In a sheet</p>
</dialog>
<dialog
  testid="guarded"
  confirmdismiss
  bind:open={isGuardedPresented}
  oncancel={(event) => event.preventDefault()}
>
  <p>Unsaved</p>
</dialog>
<dialog testid="alert" role="alertdialog" bind:open={isAlertPresented}>
  <h2>Saved</h2>
  <button>OK</button>
</dialog>
<dialog testid="cover" presentation="full-screen" bind:open={isCoverPresented}>
  <p>Cover</p>
</dialog>
<dialog
  testid="popover"
  presentation="popover"
  bind:open={isPopoverPresented}
  adaptation="popover"
  detents={[{ fraction: 0.3 }, { points: 200 }]}
>
  <p>Popover</p>
</dialog>
<sn-inspector
  bind:presented={isInspectorPresented}
  columnwidth={{ ideal: 300 }}
>
  <p>Inspector</p>
</sn-inspector>
<dialog
  testid="actions"
  role="alertdialog"
  presentation="sheet"
  bind:open={isDialogPresented}
>
  <h2>Delete?</h2>
  <button role="destructive">Delete</button>
</dialog>
<chart testid="chart" bind:xselection={picked}></chart>
<div class="flex flex-col items-center gap-0.5 w-fit">
  <ios:scene-accessory
    variant="external"
    bind:enabled={isAccessoryEnabled}
    onavailabilitychange={({ detail: available }) =>
      (isAccessoryAvailable = available)}
  >
    <p>On the big screen</p>
  </ios:scene-accessory>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="total"
  ios:accessibility-focused={isTotalFocused}
  onaccessibilityfocusedchange={({ detail: focused }) =>
    (isTotalFocused = focused)}
>
  <p>Total</p>
</div>
<button testid="read-total" onclick={() => (isTotalFocused = true)}>Read</button
>
<p testid="state">
  {JSON.stringify({
    isTotalFocused,
    notesSelection,
    name,
    short,
    isOn,
    flavor,
    volume,
    count,
    date: new Date(date).getTime(),
    tab,
    isSheetPresented,
    isGuardedPresented,
    isAlertPresented,
    isCoverPresented,
    isPopoverPresented,
    isInspectorPresented,
    isDialogPresented,
    isAccessoryEnabled,
    isAccessoryAvailable,
    submitted,
    changes,
    isExpanded,
    password,
    notes,
    price,
    toppings,
    days,
    color,
    visibility,
    column,
    query,
    isSearching,
    tokens,
    scope,
    searches,
    isNameFocused,
    echoed,
    picked,
  })}
</p>
