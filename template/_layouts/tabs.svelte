<script lang="ts">
  import { taps } from "./lib/taps";

  let count = $state(0);
</script>

<tabview>
  <tab title="Home" symbol="house">
    <navstack>
      <screen title="__DISPLAY_NAME__">
        <list>
          <sectionview>
            <txt font="title2" weight="semibold"
              >Welcome to __DISPLAY_NAME__</txt
            >
            <txt color="secondary"
              >Edit src/App.svelte and save, and the app reloads with your
              change.</txt
            >
          </sectionview>
          <sectionview>
            <btn onclick={() => count++}>Tap me</btn>
            <txt>{taps(count)}</txt>
          </sectionview>
        </list>
      </screen>
    </navstack>
  </tab>
  <tab title="Settings" symbol="gearshape">
    <navstack>
      <screen title="Settings">
        <list>
          <sectionview>
            <txt color="secondary">Add your settings here.</txt>
          </sectionview>
        </list>
      </screen>
    </navstack>
  </tab>
</tabview>
