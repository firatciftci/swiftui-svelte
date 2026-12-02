<script lang="ts">
  import { move } from "@sveltenative/swiftui";

  let tasks = $state([
    "Write",
    "Edit",
    "Publish",
    ...Array.from({ length: 27 }, (_, index) => `Task ${index + 4}`),
  ]);
  let editing = $state(false);
  let topTask: string | number | null = $state(null);
</script>

<sn-list
  variant="insetGrouped"
  contentmargins={{ top: 24 }}
  testid="tasks"
  {editing}
  bind:scrollid={topTask}
  oneditingchange={(next) => (editing = next)}
  ondelete={(indices) =>
    (tasks = tasks.filter((_, index) => !indices.includes(index)))}
  onmove={({ from, to }) => move(tasks, from, to)}
  onrefresh={() => new Promise((resolve) => setTimeout(resolve, 1000))}
>
  {#each tasks as task (task)}
    <txt tag={task}>{task}</txt>
  {/each}
  <safeareainset edge="bottom">
    <hstack spacing={12} padding background="thinMaterial">
      <button variant="bordered" onclick={() => (topTask = "Task 25")}
        >Show task 25</button
      >
      <txt testid="list-top" font="caption" color="secondary"
        >Top: {topTask ?? "none"}</txt
      >
    </hstack>
  </safeareainset>
</sn-list>
<sn-toolbar>
  <sn-edit-button />
</sn-toolbar>
