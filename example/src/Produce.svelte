<script lang="ts">
  import type { SearchToken } from "@sveltenative/swiftui";

  const kinds: Array<SearchToken & { id: string }> = [
    { id: "fruit", label: "Fruit", icon: "sf:basket" },
    { id: "vegetable", label: "Vegetable", icon: "sf:carrot" },
  ];
  const produce = [
    { name: "Apple", kind: "fruit" },
    { name: "Apricot", kind: "fruit" },
    { name: "Banana", kind: "fruit" },
    { name: "Carrot", kind: "vegetable" },
    { name: "Lemon", kind: "fruit" },
    { name: "Lettuce", kind: "vegetable" },
    { name: "Pepper", kind: "vegetable" },
  ];

  let query = $state("");
  let tokens = $state<Array<SearchToken>>([]);
  let searching = $state(false);
  let submitted = $state<string | null>(null);
  let picked = $state<string | number | null>(null);

  const needle = $derived(query.trim().toLowerCase());
  const chosen = $derived(
    tokens.map((token) => (typeof token === "string" ? token : token.id)),
  );
  const matches = $derived(
    produce.filter(
      (item) =>
        (chosen.length === 0 || chosen.includes(item.kind)) &&
        item.name.toLowerCase().includes(needle),
    ),
  );
  const letters = $derived([
    ...new Set(matches.map((item) => item.name.charAt(0))),
  ]);
  const completions = $derived(
    needle === ""
      ? []
      : matches.filter(
          (item) =>
            item.name.toLowerCase().startsWith(needle) &&
            item.name.toLowerCase() !== needle,
        ),
  );
</script>

<sn-screen title="Produce" titledisplaymode="inline">
  <sn-list bind:selection={picked} sectionindex="visible">
    <p color="secondary" ios:row-separator="hidden">
      Type a name, or pick Fruit or Vegetable to filter by kind.
    </p>
    <p
      testid="search-state"
      font="caption"
      color="secondary"
      ios:row-separator="hidden"
      ios:row-insets={{ top: 2, bottom: 2, horizontal: 20 }}
    >
      {searching ? "Searching" : "Not searching"} · {submitted == null
        ? "No search yet"
        : `Last search: ${submitted}`}
    </p>
    <p
      testid="selected-produce"
      font="caption"
      color="secondary"
      ios:row-insets={{ top: 2, bottom: 10, horizontal: 20 }}
    >
      {picked == null ? "Tap a row to select it" : `Selected: ${picked}`}
    </p>
    {#each letters as letter (letter)}
      <sn-section header={letter} indexlabel={letter}>
        {#each matches.filter( (item) => item.name.startsWith(letter) ) as item (item.name)}
          <sn-label
            tag={item.name}
            title={item.name}
            icon={item.kind === "fruit" ? "sf:basket" : "sf:carrot"}
          />
        {/each}
      </sn-section>
    {/each}
    {#if matches.length === 0}
      <sn-empty variant="search" {query} />
    {/if}
  </sn-list>
  <sn-search
    bind:value={query}
    bind:tokens
    bind:presented={searching}
    suggestedtokens={needle === ""
      ? kinds.filter((kind) => !chosen.includes(kind.id))
      : []}
    prompt="Fruits and vegetables"
    placement="navigationBarDrawer"
    drawer="always"
    onsubmit={() => {
      const labels = tokens.map((token) =>
        typeof token === "string" ? token : token.label,
      );
      submitted = [...labels, query.trim()].filter(Boolean).join(" ");
    }}
  >
    {#each completions as item (item.name)}
      <sn-label
        title={item.name}
        icon="sf:magnifyingglass"
        ios:completion={item.name}
      />
    {/each}
  </sn-search>
</sn-screen>
