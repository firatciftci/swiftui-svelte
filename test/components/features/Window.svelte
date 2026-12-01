<script lang="ts">
  let width = $state(0);
  let height = $state(0);
  let online = $state(false);
  let ratio = $state(0);
  let resizes = $state(0);
  const keys: Array<string> = $state([]);
</script>

<svelte:head>
  <title>Not shown</title>
  {@html "<meta name='robots' content='none'>"}
</svelte:head>
<svelte:window
  onkeydown={(event) => keys.push(`down ${event.key}`)}
  onkeyup={(event) => keys.push(`up ${event.key}`)}
  onresize={() => (resizes += 1)}
  bind:innerWidth={width}
  bind:innerHeight={height}
  bind:online
  bind:devicePixelRatio={ratio}
/>
<txt testid="window">{width}x{height} {ratio} {online} {resizes}</txt>
<txt testid="keys">{keys.join(", ")}</txt>
