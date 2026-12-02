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
  <scrollview testid="scroller" onscroll={scrolled}>
    <txt>Offset {offset}</txt>
  </scrollview>
{:else}
  <scrollview testid="scroller"><txt>Offset {offset}</txt></scrollview>
{/if}
{#if watchesSize}
  <vstack testid="box" onresize={resized}><txt>Width {width}</txt></vstack>
{:else}
  <vstack testid="box"><txt>Width {width}</txt></vstack>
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
<txt>Primary {primaryActions}</txt>
<vstack testid="regions" onreservedregionschange={(found) => (regions = found)}>
  <txt>Regions {regions.map((region) => region.kind).join(",")}</txt>
</vstack>
