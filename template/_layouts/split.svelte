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
      onselectionchange={({ detail: tag }) => (page = tag)}
    >
      <sn-label tag="welcome" title="Welcome" icon="sf:hand.wave" />
      <sn-label tag="counter" title="Counter" icon="sf:number" />
    </sn-list>
  </sn-screen>
  {#if page === "counter"}
    <sn-screen title="Counter">
      <sn-list>
        <sn-section>
          <button onclick={() => count++}>Tap me</button>
          <p>{taps(count)}</p>
        </sn-section>
      </sn-list>
    </sn-screen>
  {:else}
    <sn-screen title="Welcome">
      <sn-list>
        <sn-section>
          <p font="title2" weight="semibold">Welcome to __DISPLAY_NAME__</p>
          <p color="secondary">
            Edit src/App.svelte and save, and the app reloads with your change.
          </p>
        </sn-section>
      </sn-list>
    </sn-screen>
  {/if}
</sn-split>
