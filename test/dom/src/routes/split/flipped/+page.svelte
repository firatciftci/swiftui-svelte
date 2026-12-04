<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Split Flipped";

  let isWide = $state(true);
</script>

<button testid="toggle-wide" onclick={() => (isWide = !isWide)}>Wide</button>
<sn-split testid="split">
  <vstack testid="sidebar">
    <p>Plain sidebar</p>
  </vstack>
  {#if isWide}
    <sn-screen title="Middle" testid="content">
      <p>Middle</p>
    </sn-screen>
  {/if}
  <sn-screen title="Detail" testid="detail">
    <p>Detail</p>
  </sn-screen>
</sn-split>
