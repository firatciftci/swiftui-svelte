<script lang="ts">
  const fruits = ["Apples", "Pears", "Plums"];
  let path: Array<string | number> = $state([]);
</script>

<navstack bind:path containerbackground="orange.gradient">
  <screen title="Fruits">
    <list scrollcontentbackground="hidden">
      {#each fruits as fruit (fruit)}
        <navlink value={fruit}>{fruit}</navlink>
      {/each}
    </list>
  </screen>
  {#each path as fruit, depth (depth)}
    <screen title={String(fruit)}>
      <txt>{fruit} are in season.</txt>
    </screen>
  {/each}
</navstack>
