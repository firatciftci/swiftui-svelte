<script lang="ts">
  const golden = Math.PI * (3 - Math.sqrt(5));
  const dots = Array.from({ length: 500 }, (_, index) => {
    const radius = 5.6 * Math.sqrt(index);
    const angle = index * golden;
    return {
      color: `hsl(${(index * 0.6) % 360} 80% 55%)` as const,
      index,
      size: 2 + index / 160,
      x: 130 + radius * Math.cos(angle),
      y: 130 + radius * Math.sin(angle),
    };
  });
</script>

<div class="flex flex-col items-start gap-3 w-full p-4">
  <p font="title" weight="bold">Canvas</p>
  <canvasview
    class="self-stretch"
    testid="sunflower-canvas"
    height={260}
    viewBox="0 0 260 260"
  >
    <title>A sunflower made of 500 dots</title>
    {#each dots as dot (dot.index)}
      <circle cx={dot.x} cy={dot.y} r={dot.size} fill={dot.color} />
    {/each}
  </canvasview>
  <p font="caption" color="secondary">
    500 circles, drawn in one pass by a single Canvas.
  </p>
</div>
