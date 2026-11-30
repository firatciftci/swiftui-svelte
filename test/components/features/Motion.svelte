<script lang="ts">
  import { flip } from "svelte/animate";
  import { cubicIn } from "svelte/easing";
  import { blur, fade, fly, scale, slide } from "svelte/transition";

  const { items = [1, 2, 3] }: { items?: Array<number> } = $props();
</script>

<txt testid="fade" transition:fade>Fade</txt>
<txt testid="fly" in:fly={{ y: 20, duration: 300 }} out:fade>Fly</txt>
<txt testid="fly-left" transition:fly={{ x: -40, opacity: 1 }}>Fly left</txt>
<txt testid="scale" transition:scale={{ easing: cubicIn, delay: 50 }}>Scale</txt
>
<txt testid="scale-from" in:scale={{ start: 0.9, opacity: 1 }}>Scale from</txt>
<txt testid="slide" out:slide={{ axis: "x" }}>Slide</txt>
<txt testid="blur" transition:blur|global animation="bouncy">Blur</txt>
<vstack testid="list">
  {#each items as item (item)}
    <txt animate:flip={{ duration: 200 }}>{item}</txt>
  {/each}
</vstack>
