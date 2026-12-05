<script lang="ts">
  import { flip } from "svelte/animate";
  import { cubicIn } from "svelte/easing";
  import { blur, fade, fly, scale, slide } from "svelte/transition";

  const { items = [1, 2, 3] }: { items?: Array<number> } = $props();
</script>

<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="fade"
  transition:fade
>
  <p>Fade</p>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="fly"
  in:fly={{ y: 20, duration: 300 }}
  out:fade
>
  <p>Fly</p>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="fly-left"
  transition:fly={{ x: -40, opacity: 1 }}
>
  <p>Fly left</p>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="scale"
  transition:scale={{ easing: cubicIn, delay: 50 }}
>
  <p>Scale</p>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="scale-from"
  in:scale={{ start: 0.9, opacity: 1 }}
>
  <p>Scale from</p>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="slide"
  out:slide={{ axis: "x" }}
>
  <p>Slide</p>
</div>
<div
  class="flex flex-col items-center gap-0.5 w-fit"
  testid="blur"
  transition:blur|global
  animation="bouncy"
>
  <p>Blur</p>
</div>
<div class="flex flex-col items-center gap-0.5 w-fit" testid="list">
  {#each items as item (item)}
    <div
      class="flex flex-col items-center gap-0.5 w-fit"
      animate:flip={{ duration: 200 }}
    >
      <p>{item}</p>
    </div>
  {/each}
</div>
