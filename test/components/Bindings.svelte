<script lang="ts">
  import type { SearchToken } from "@sveltenative/swiftui";

  let name = $state("");
  let short = $state("");
  let isOn = $state(false);
  let flavor = $state("vanilla");
  let volume = $state(0.5);
  let count = $state(1);
  let date = $state(new Date(0));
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
  let color = $state("#FF0000");
  let isCoverPresented = $state(false);
  let isPopoverPresented = $state(false);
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

<textfield
  testid="name"
  bind:value={name}
  bind:focused={isNameFocused}
  oninput={() => (echoed = name)}
  onsubmit={() => submitted++}
></textfield>
<btn testid="blur" onclick={() => (isNameFocused = false)}>Done</btn>
<textfield
  testid="short"
  bind:value={() => short, (next) => (short = next.slice(0, 3))}
></textfield>
<securefield testid="password" bind:value={password} contenttype="password"
></securefield>
<texteditor testid="notes" bind:value={notes} bind:selection={notesSelection}
></texteditor>
<btn
  testid="select-notes"
  onclick={() => (notesSelection = { start: 0, end: 2 })}>Select</btn
>
<textfield testid="price" bind:value={price} format={{ currency: "USD" }}
></textfield>
<picker multiple testid="toppings" label="Toppings" bind:value={toppings}>
  <choice value="cheese">Cheese</choice>
  <choice value="olives">Olives</choice>
</picker>
<multidatepicker testid="days" bind:value={days}>Days</multidatepicker>
<colorpicker testid="color" bind:value={color}>Color</colorpicker>
<toggle testid="on" bind:checked={isOn} onchange={() => changes++}>Wi-Fi</toggle
>
<picker testid="flavor" bind:value={flavor}>
  <choice value="vanilla">Vanilla</choice>
  <choice value="mint">Mint</choice>
</picker>
<slider testid="volume" bind:value={volume}></slider>
<stepper testid="count" bind:value={count} min={0} max={3}>Count</stepper>
<datepicker testid="date" bind:value={date}></datepicker>
<navsplitview testid="split" bind:visibility bind:compactcolumn={column}>
  <screen title="Sidebar" />
  <screen title="Content" />
  <screen title="Detail" />
</navsplitview>
<vstack>
  <searchable
    bind:value={query}
    bind:presented={isSearching}
    bind:tokens
    bind:scope
    scopes={["all", { value: "recent", title: "Recent" }]}
    onsubmit={() => searches++}
  >
    <txt completion="Apple">Apple</txt>
  </searchable>
</vstack>
<tabview testid="tabs" bind:selection={tab}>
  <tab title="Home" value="home"><txt>Home</txt></tab>
  <tab title="Settings" value="settings"><txt>Settings</txt></tab>
</tabview>
<btn
  testid="open"
  onclick={() => {
    isSheetPresented = true;
    isAlertPresented = true;
    isCoverPresented = true;
    isPopoverPresented = true;
    isInspectorPresented = true;
    isDialogPresented = true;
  }}>Open</btn
>
<disclosuregroup testid="more" title="More" bind:expanded={isExpanded}>
  <txt>Details</txt>
</disclosuregroup>
<sheet bind:presented={isSheetPresented}><txt>In a sheet</txt></sheet>
<alert bind:presented={isAlertPresented} title="Saved"><btn>OK</btn></alert>
<fullscreencover bind:presented={isCoverPresented}
  ><txt>Cover</txt></fullscreencover
>
<popover
  bind:presented={isPopoverPresented}
  adaptation="popover"
  detents={[{ fraction: 0.3 }, { points: 200 }]}
>
  <txt>Popover</txt>
</popover>
<inspector bind:presented={isInspectorPresented} columnwidth={{ ideal: 300 }}>
  <txt>Inspector</txt>
</inspector>
<confirmationdialog bind:presented={isDialogPresented} title="Delete?">
  <btn role="destructive">Delete</btn>
</confirmationdialog>
<chart testid="chart" bind:xselection={picked}></chart>
<vstack>
  <sceneaccessory
    variant="external"
    bind:enabled={isAccessoryEnabled}
    onavailabilitychange={(available) => (isAccessoryAvailable = available)}
  >
    <txt>On the big screen</txt>
  </sceneaccessory>
</vstack>
<txt testid="total" bind:a11yfocused={isTotalFocused}>Total</txt>
<btn testid="read-total" onclick={() => (isTotalFocused = true)}>Read</btn>
<txt testid="state"
  >{JSON.stringify({
    isTotalFocused,
    notesSelection,
    name,
    short,
    isOn,
    flavor,
    volume,
    count,
    date: date.getTime(),
    tab,
    isSheetPresented,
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
  })}</txt
>
