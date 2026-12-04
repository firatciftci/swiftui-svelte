<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Split Stack";

  const names = ["Ada", "Grace"];
  let selected = $state<string | null>(null);
  let path: Array<string> = $state([]);
  let column = $state<"sidebar" | "content" | "detail">("sidebar");
</script>

<p testid="stack-state">{column} {path.join("/")}</p>
<sn-split testid="split" bind:compactcolumn={column}>
  <sn-screen title="People" testid="sidebar">
    <sn-list>
      {#each names as name (name)}
        <sn-link
          value={name}
          testid="person-{name}"
          onclick={() => {
            selected = name;
            path = [];
          }}>{name}</sn-link
        >
      {/each}
    </sn-list>
  </sn-screen>
  <sn-stack bind:path testid="detail" columnwidth={300}>
    <sn-screen title={selected ?? "Nobody"} testid="detail-root">
      {#if selected != null}
        <sn-link value="about" testid="about">About {selected}</sn-link>
      {/if}
    </sn-screen>
    {#each path as item (item)}
      <sn-screen title="About" testid="detail-about">
        <p testid="about-text">About {selected}.</p>
      </sn-screen>
    {/each}
  </sn-stack>
</sn-split>
