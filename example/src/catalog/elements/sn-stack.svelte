<script lang="ts">
  const fruits = ["Apples", "Pears", "Plums"];
  let path: Array<string | number> = $state([]);
</script>

<sn-stack bind:path containerbackground="orange.gradient">
  <sn-screen title="Fruits">
    <sn-list scrollcontentbackground="hidden">
      {#each fruits as fruit (fruit)}
        <sn-link value={fruit}>{fruit}</sn-link>
      {/each}
    </sn-list>
  </sn-screen>
  {#each path as fruit, depth (depth)}
    <sn-screen title={String(fruit)}>
      <p>{fruit} are in season.</p>
    </sn-screen>
  {/each}
</sn-stack>
