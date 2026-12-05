<script lang="ts">
  import type {
    ReservedRegion,
    ScrollGeometry,
    Size,
  } from "@sveltenative/core";

  let showsScroll = $state(true);
  let watchesSize = $state(false);
  let offset = $state(0);
  let phase = $state("idle");
  let ended = $state(0);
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
  <div
    class="overflow-y-auto"
    testid="scroller"
    onscroll={({ detail }) => scrolled(detail)}
    onsnscrollphase={({ detail }) => (phase = detail.phase)}
    onscrollend={() => (ended += 1)}
  >
    <p>Offset {offset} {phase}, ended {ended}</p>
  </div>
{:else}
  <div class="overflow-y-auto" testid="scroller"><p>Offset {offset}</p></div>
{/if}
{#if watchesSize}
  <div
    class="flex flex-col items-center gap-0.5 w-fit"
    testid="box"
    onresize={({ detail }) => resized(detail)}
  >
    <p>Width {width}</p>
  </div>
{:else}
  <div class="flex flex-col items-center gap-0.5 w-fit" testid="box">
    <p>Width {width}</p>
  </div>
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
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="regions"
  onreservedregionschange={({ detail: found }) => (regions = found)}
>
  <p>Regions {regions.map((region) => region.kind).join(",")}</p>
</div>
