<script lang="ts">
  import { move } from "@sveltenative/core";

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
  ios:content-margins={{ top: 24 }}
  testid="tasks"
  {editing}
  bind:scrollid={topTask}
  oneditingchange={({ detail: next }) => (editing = next)}
  ondelete={({ detail: indices }) =>
    (tasks = tasks.filter((_, index) => !indices.includes(index)))}
  onmove={({ detail: { from, to } }) => move(tasks, from, to)}
  onrefresh={() => new Promise((resolve) => setTimeout(resolve, 1000))}
>
  {#each tasks as task (task)}
    <p tag={task}>{task}</p>
  {/each}
  <safeareainset edge="bottom">
    <div
      class="flex items-center gap-3 w-fit p-4"
      background="systemBackground"
    >
      <button variant="bordered" onclick={() => (topTask = "Task 25")}
        >Show task 25</button
      >
      <p testid="list-top" font="caption" color="secondary">
        Top: {topTask ?? "none"}
      </p>
    </div>
  </safeareainset>
</sn-list>
<sn-toolbar>
  <sn-edit-button />
</sn-toolbar>
