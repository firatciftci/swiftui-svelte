<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";
  import Farewell from "../../../Farewell.svelte";

  const screen = useScreen();
  screen.title = "Rows";

  let names = $state(["Ada", "Grace", "Edsger"]);
  let isShown = $state(true);
  let isFarewellShown = $state(true);
  let query = $state("");
  let search: HTMLElement | null | undefined = $state();
  const rows: Array<HTMLElement | null | undefined> = $state([]);
  const plain: Array<HTMLElement | null | undefined> = $state([]);
  const clicks: Array<{ name: string; target: EventTarget | null }> = [];
  const inputs: Array<EventTarget | null> = [];
  const farewells: Array<string | undefined> = [];

  $effect(() => {
    Object.assign(globalThis, {
      rowHandles: { rows, plain, search, clicks, inputs, farewells },
    });
  });
</script>

<sn-stack>
  <sn-screen title="Rows" testid="rows-screen">
    <sn-search
      bind:this={search}
      bind:value={query}
      prompt="Find people"
      oninput={(event) => inputs.push(event.currentTarget)}
    ></sn-search>
    <button testid="remove-first" onclick={() => (names = names.slice(1))}
      >Remove first</button
    >
    <button testid="reverse" onclick={() => (names = names.toReversed())}
      >Reverse</button
    >
    <button testid="toggle" onclick={() => (isShown = !isShown)}>Toggle</button>
    <button testid="forget-search" onclick={() => (search = null)}
      >Forget search</button
    >
    <button
      testid="toggle-farewell"
      onclick={() => (isFarewellShown = !isFarewellShown)}
      >Toggle farewell</button
    >
    {#if isFarewellShown}
      <Farewell record={(text) => farewells.push(text)} />
    {/if}
    {#if isShown}
      <div testid="rows">
        {#each names as name, index (name)}
          <sn-link
            testid="link-{name}"
            bind:this={rows[index]}
            onclick={(event) =>
              clicks.push({ name, target: event.currentTarget })}
            >{name}</sn-link
          >
          <span testid="plain-{name}" bind:this={plain[index]}>{name}</span>
        {/each}
      </div>
    {/if}
  </sn-screen>
</sn-stack>
