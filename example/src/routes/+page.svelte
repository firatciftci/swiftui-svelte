<script lang="ts">
  import { goto } from "$app/navigation";
  import { tick } from "svelte";
  import { move } from "@sveltenative/core";
  import { useScreen } from "@sveltenative/core/kit";
  import { addTodo, removeTodo, todos } from "../todos.svelte";

  let draft = $state("");
  let confirming = $state(false);
  let field = $state<HTMLInputElement | null>(null);
  let rows = $state<HTMLElement | null>(null);

  const screen = useScreen();
  screen.title = "To-dos";

  const remaining = $derived(todos.filter((todo) => !todo.done).length);
  const finished = $derived(todos.length - remaining);
  let query = $state("");
  let filter = $state("all");
  const needle = $derived(query.trim().toLowerCase());
  const visible = $derived(
    todos.filter(
      (todo) =>
        (filter === "all" || todo.done === (filter === "done")) &&
        todo.title.toLowerCase().includes(needle),
    ),
  );

  function add() {
    const title = draft.trim();
    if (title === "") return false;
    addTodo(title);
    draft = "";
    return true;
  }
</script>

<sn-list animated bind:this={rows}>
  <div class="flex items-center gap-2 w-full">
    <input
      class="flex-1"
      testid="new-todo"
      bind:this={field}
      placeholder="New to-do"
      value={draft}
      oninput={(event) => (draft = event.currentTarget.value)}
      onchange={() => {
        if (add()) field?.focus();
      }}
    />
    <button
      variant="prominent"
      onclick={async () => {
        if (!add()) return;
        field?.blur();
        await tick();
        rows?.lastElementChild?.scrollIntoView({
          block: "end",
          behavior: "smooth",
        });
      }}
    >
      Add
    </button>
  </div>

  <sn-section
    ondelete={({ detail: indices }) => {
      const ids = indices.map((index) => visible[index]?.id);
      for (const id of ids) if (id != null) removeTodo(id);
    }}
    onmove={needle === "" && filter === "all"
      ? ({ detail: { from, to } }) => move(todos, from, to)
      : undefined}
  >
    {#each visible as todo (todo.id)}
      <div
        class="flex items-center gap-3 w-full"
        ios:row-background={todo.done ? "#34C7591F" : undefined}
      >
        <label class="flex-1"
          ><input
            type="checkbox"
            checked={todo.done}
            onchange={(event) => (todo.done = event.currentTarget.checked)}
          />
          {todo.title}
        </label>
        <button onclick={() => void goto(`/todos/${todo.id}`)}>
          <sn-icon name="sf:chevron.right" label="Details" color="secondary"
          ></sn-icon>
        </button>
        <sn-swipe-actions>
          <button role="destructive" onclick={() => removeTodo(todo.id)}>
            <sn-icon name="sf:trash" label="Delete"></sn-icon>
          </button>
        </sn-swipe-actions>
        <sn-context-menu>
          <button onclick={() => (todo.done = !todo.done)}>
            {#if todo.done}
              <sn-label title="Mark as not done" icon="sf:circle"></sn-label>
            {:else}
              <sn-label title="Mark as done" icon="sf:checkmark.circle"
              ></sn-label>
            {/if}
          </button>
          <button onclick={() => void goto(`/todos/${todo.id}`)}>
            <sn-label title="Show details" icon="sf:info.circle"></sn-label>
          </button>
          <hr />
          <button role="destructive" onclick={() => removeTodo(todo.id)}>
            <sn-label title="Delete" icon="sf:trash"></sn-label>
          </button>
          <div
            class="flex flex-col items-start gap-1.5 w-fit p-5"
            slot="preview"
          >
            <p font="headline">{todo.title}</p>
            <p font="subheadline" color="secondary">
              {todo.done ? "Done" : "Not done yet"}
            </p>
          </div>
        </sn-context-menu>
      </div>
    {/each}
  </sn-section>

  {#if visible.length === 0 && needle !== ""}
    <sn-empty variant="search" {query}></sn-empty>
  {/if}

  <p font="footnote" color="secondary">
    {remaining === 0 ? "All done" : `${remaining} left`}
  </p>
</sn-list>

<sn-search
  bind:value={query}
  bind:scope={filter}
  onpresentedchange={({ detail: presented }) => {
    if (!presented) filter = "all";
  }}
  prompt="Search to-dos"
  placement="navigationBarDrawer"
  drawer="always"
  scopes={[
    { value: "all", title: "All" },
    { value: "open", title: "Open" },
    { value: "done", title: "Done" },
  ]}
></sn-search>

<sn-toolbar placement="leading">
  <sn-edit-button />
</sn-toolbar>

{#if finished > 0}
  <sn-toolbar>
    <button onclick={() => (confirming = true)}>Clear done</button>
  </sn-toolbar>
{/if}

<dialog bind:open={confirming} role="alertdialog">
  <h2>Clear finished to-dos?</h2>
  <p>{finished === 1 ? "1 to-do" : `${finished} to-dos`} will be removed.</p>
  <button role="cancel">Cancel</button>
  <button
    role="destructive"
    onclick={() => {
      for (const todo of todos.filter((todo) => todo.done)) {
        removeTodo(todo.id);
      }
    }}
  >
    Clear
  </button>
</dialog>
