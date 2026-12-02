<script lang="ts">
  import { back } from "$app/navigation";
  import { Link, useScreen } from "@sveltenative/swiftui/kit";
  import type { PageProps } from "./$types";
  import { removeTodo, todos } from "../../../todos.svelte";

  const { data }: PageProps = $props();

  const screen = useScreen();
  const todo = $derived(todos.find((todo) => todo.id === data.id));
  const next = $derived(
    todos[todos.findIndex((todo) => todo.id === data.id) + 1],
  );

  $effect.pre(() => {
    screen.title = todo?.title ?? "";
  });
</script>

{#if todo}
  <sn-list>
    <input
      placeholder="Title"
      value={todo.title}
      oninput={(value) => (todo.title = value)}
    />
    <label
      ><input
        type="checkbox"
        checked={todo.done}
        onchange={(checked) => (todo.done = checked)}
      />
      Done
    </label>
    <button
      variant="automatic"
      role="destructive"
      onclick={() => {
        back();
        removeTodo(data.id);
      }}
    >
      Delete
    </button>
    {#if next != null}
      <Link href="/todos/{next.id}" preload="viewport">Next: {next.title}</Link>
    {/if}
  </sn-list>
{/if}
