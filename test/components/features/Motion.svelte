<script lang="ts">
  import { flip } from "svelte/animate";
  import { cubicIn } from "svelte/easing";
  import { blur, fade, fly, scale, slide } from "svelte/transition";

  const { items = [1, 2, 3] }: { items?: Array<number> } = $props();
</script>

<vstack testid="fade" transition:fade>
  <p>Fade</p>
</vstack>
<vstack testid="fly" in:fly={{ y: 20, duration: 300 }} out:fade>
  <p>Fly</p>
</vstack>
<vstack testid="fly-left" transition:fly={{ x: -40, opacity: 1 }}>
  <p>Fly left</p>
</vstack>
<vstack testid="scale" transition:scale={{ easing: cubicIn, delay: 50 }}>
  <p>Scale</p>
</vstack>
<vstack testid="scale-from" in:scale={{ start: 0.9, opacity: 1 }}>
  <p>Scale from</p>
</vstack>
<vstack testid="slide" out:slide={{ axis: "x" }}>
  <p>Slide</p>
</vstack>
<vstack testid="blur" transition:blur|global animation="bouncy">
  <p>Blur</p>
</vstack>
<vstack testid="list">
  {#each items as item (item)}
    <vstack animate:flip={{ duration: 200 }}>
      <p>{item}</p>
    </vstack>
  {/each}
</vstack>
