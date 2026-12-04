<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Stack";

  let path: Array<number> = $state([]);
</script>

<sn-stack bind:path>
  <sn-screen title="Level 0">
    <button testid="push" onclick={() => (path = [...path, path.length + 1])}
      >Push</button
    >
  </sn-screen>
  {#each path as level (level)}
    <sn-screen title="Level {level}">
      <button
        testid="push-{level}"
        onclick={() => (path = [...path, path.length + 1])}>Push</button
      >
      <button testid="insert-{level}" onclick={() => (path = [0.5, ...path])}
        >Insert</button
      >
    </sn-screen>
  {/each}
</sn-stack>
