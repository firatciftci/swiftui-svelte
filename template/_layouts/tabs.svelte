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
            <p font="title2" weight="semibold"
              >Welcome to __DISPLAY_NAME__</p
            >
            <p color="secondary"
              >Edit src/App.svelte and save, and the app reloads with your
              change.</p
            >
          </sn-section>
          <sn-section>
            <button onclick={() => count++}>Tap me</button>
            <p>{taps(count)}</p>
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
            <p color="secondary">Add your settings here.</p>
          </sn-section>
        </sn-list>
      </sn-screen>
    </sn-stack>
  </sn-tab>
</sn-tabs>
