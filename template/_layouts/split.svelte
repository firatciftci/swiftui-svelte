<script lang="ts">
  import { taps } from "./lib/taps";

  let page = $state<string | number | null>("welcome");
  let count = $state(0);
</script>

<sn-split>
  <sn-screen title="__DISPLAY_NAME__">
    <sn-list
      testid="sidebar"
      selection={page}
      onselectionchange={(tag) => (page = tag)}
    >
      <sn-label tag="welcome" title="Welcome" symbol="hand.wave" />
      <sn-label tag="counter" title="Counter" symbol="number" />
    </sn-list>
  </sn-screen>
  {#if page === "counter"}
    <sn-screen title="Counter">
      <sn-list>
        <sn-section>
          <button onclick={() => count++}>Tap me</button>
          <txt>{taps(count)}</txt>
        </sn-section>
      </sn-list>
    </sn-screen>
  {:else}
    <sn-screen title="Welcome">
      <sn-list>
        <sn-section>
          <txt font="title2" weight="semibold">Welcome to __DISPLAY_NAME__</txt>
          <txt color="secondary"
            >Edit src/App.svelte and save, and the app reloads with your change.</txt
          >
        </sn-section>
      </sn-list>
    </sn-screen>
  {/if}
</sn-split>
