<script lang="ts">
  import type {
    ReservedRegion,
    ScrollGeometry,
    Size,
  } from "@sveltenative/swiftui";

  let showsScroll = $state(true);
  let watchesSize = $state(false);
  let offset = $state(0);
  let width = $state(0);
  let primaryActions = $state(0);
  let regions = $state<Array<ReservedRegion>>([]);

  function scrolled(scroll: ScrollGeometry) {
    offset = scroll.y;
  }

  function resized(size: Size) {
    width = size.width;
  }
</script>

{#if showsScroll}
  <scrollview testid="scroller" onscroll={({ detail }) => scrolled(detail)}>
    <p>Offset {offset}</p>
  </scrollview>
{:else}
  <scrollview testid="scroller"><p>Offset {offset}</p></scrollview>
{/if}
{#if watchesSize}
  <vstack testid="box" onresize={({ detail }) => resized(detail)}
    ><p>Width {width}</p></vstack
  >
{:else}
  <vstack testid="box"><p>Width {width}</p></vstack>
{/if}
<button testid="toggle-scroll" onclick={() => (showsScroll = !showsScroll)}
  >Scroll</button
>
<button testid="toggle-size" onclick={() => (watchesSize = !watchesSize)}
  >Size</button
>
<sn-menu testid="menu" title="Actions" onprimaryaction={() => primaryActions++}>
  <button>Copy</button>
</sn-menu>
<sn-menu testid="plain-menu" title="More"><button>Paste</button></sn-menu>
<p>Primary {primaryActions}</p>
<vstack
  testid="regions"
  onreservedregionschange={({ detail: found }) => (regions = found)}
>
  <p>Regions {regions.map((region) => region.kind).join(",")}</p>
</vstack>
