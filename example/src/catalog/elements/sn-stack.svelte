<script lang="ts">
  const fruits = ["Apples", "Pears", "Plums"];
  let path: Array<string | number> = $state([]);
</script>

<sn-stack bind:path containerbackground="orange.gradient">
  <sn-screen title="Fruits">
    <sn-list scrollcontentbackground="hidden">
      {#each fruits as fruit (fruit)}
        <navlink value={fruit}>{fruit}</navlink>
      {/each}
    </sn-list>
  </sn-screen>
  {#each path as fruit, depth (depth)}
    <sn-screen title={String(fruit)}>
      <txt>{fruit} are in season.</txt>
    </sn-screen>
  {/each}
</sn-stack>
