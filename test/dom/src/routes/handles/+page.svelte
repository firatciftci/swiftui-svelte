<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Handles";

  const names = ["Ada", "Grace", "Edsger"];
  let query = $state("");
  let page: HTMLElement | undefined = $state();
  let list: HTMLElement | undefined = $state();
  let search: HTMLElement | undefined = $state();
  const rows: Array<HTMLElement | undefined> = $state([]);

  $effect(() => {
    Object.assign(globalThis, { handles: { page, list, search, rows } });
  });
</script>

<sn-stack>
  <sn-screen title="Handles" testid="handles-screen" bind:this={page}>
    <sn-search bind:this={search} bind:value={query} prompt="Find people"
    ></sn-search>
    <p testid="query">Query: {query}</p>
    <div style="block-size: 2000px"></div>
    <sn-list testid="handles-list" bind:this={list}>
      {#each names as name, index (name)}
        <sn-label title={name} testid="row-{name}" bind:this={rows[index]} />
      {/each}
    </sn-list>
  </sn-screen>
</sn-stack>
