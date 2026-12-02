<script lang="ts">
  import { taps } from "./lib/taps";

  let count = $state(0);
</script>

<sn-tabs>
  <sn-tab title="Home" symbol="house">
    <sn-stack>
      <sn-screen title="__DISPLAY_NAME__">
        <sn-list>
          <sn-section>
            <txt font="title2" weight="semibold"
              >Welcome to __DISPLAY_NAME__</txt
            >
            <txt color="secondary"
              >Edit src/App.svelte and save, and the app reloads with your
              change.</txt
            >
          </sn-section>
          <sn-section>
            <button onclick={() => count++}>Tap me</button>
            <txt>{taps(count)}</txt>
          </sn-section>
        </sn-list>
      </sn-screen>
    </sn-stack>
  </sn-tab>
  <sn-tab title="Settings" symbol="gearshape">
    <sn-stack>
      <sn-screen title="Settings">
        <sn-list>
          <sn-section>
            <txt color="secondary">Add your settings here.</txt>
          </sn-section>
        </sn-list>
      </sn-screen>
    </sn-stack>
  </sn-tab>
</sn-tabs>
