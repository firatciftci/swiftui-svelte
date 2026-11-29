<script lang="ts">
  import { taps } from "./lib/taps";

  let page = $state<string | number | null>("welcome");
  let count = $state(0);
</script>

<navsplitview>
  <screen title="__DISPLAY_NAME__">
    <list
      testid="sidebar"
      selection={page}
      onselectionchange={(tag) => (page = tag)}
    >
      <labelview tag="welcome" title="Welcome" symbol="hand.wave" />
      <labelview tag="counter" title="Counter" symbol="number" />
    </list>
  </screen>
  {#if page === "counter"}
    <screen title="Counter">
      <list>
        <sectionview>
          <btn onclick={() => count++}>Tap me</btn>
          <txt>{taps(count)}</txt>
        </sectionview>
      </list>
    </screen>
  {:else}
    <screen title="Welcome">
      <list>
        <sectionview>
          <txt font="title2" weight="semibold">Welcome to __DISPLAY_NAME__</txt>
          <txt color="secondary"
            >Edit src/App.svelte and save, and the app reloads with your change.</txt
          >
        </sectionview>
      </list>
    </screen>
  {/if}
</navsplitview>
