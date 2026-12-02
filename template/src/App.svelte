<script lang="ts">
  import { taps } from "./lib/taps";

  let count = $state(0);
</script>

<sn-stack>
  <sn-screen title="__DISPLAY_NAME__">
    <sn-list>
      <sn-section>
        <p font="title2" weight="semibold">Welcome to __DISPLAY_NAME__</p>
        <p color="secondary"
          >Edit src/App.svelte and save, and the app reloads with your change.</p
        >
      </sn-section>
      <sn-section>
        <button onclick={() => count++}>Tap me</button>
        <p>{taps(count)}</p>
      </sn-section>
    </sn-list>
  </sn-screen>
</sn-stack>
