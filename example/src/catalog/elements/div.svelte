<script lang="ts">
  import { withAnimation } from "@sveltenative/swiftui";

  const tiles = ["One", "Two", "Three"];
  let isRow = $state(false);
  let created = $state(0);
</script>

<article class="flex flex-col gap-3">
  <header class="flex items-center gap-2">
    <div class="size-8 shrink-0 rounded-full bg-blue-500"></div>
    <p class="grow font-semibold">Ada Lovelace</p>
    <p class="text-gray-500">1815</p>
  </header>
  <section class="grid grid-cols-3 gap-2">
    <div class="col-span-full rounded-md bg-gray-200 p-2">
      <p>Analyst</p>
    </div>
    <div class="rounded-md bg-gray-200 p-2"><p>Poet</p></div>
    <div class="col-span-2 rounded-md bg-gray-200 p-2">
      <p>Mathematician</p>
    </div>
  </section>
  <div class="@container flex flex-col gap-2">
    <div class="flex flex-col gap-2 @sm:flex-row">
      <button variant="bordered">Save the draft</button>
      <button variant="prominent">Publish it now</button>
    </div>
    <p class="text-sm text-gray-500">
      The buttons sit side by side when their container is at least 384 points
      wide.
    </p>
  </div>
  <div class="flex flex-col items-start gap-2">
    <button
      variant="bordered"
      onclick={() => withAnimation(() => (isRow = !isRow), "bouncy")}
      >Switch layout</button
    >
    <div class={isRow ? "flex gap-3" : "flex flex-col gap-3"}>
      {#each tiles as tile (tile)}
        <p
          class="size-16 rounded-lg bg-indigo-500 p-2 text-white"
          testid="tile-{tile}"
          onappear={() => created++}
        >
          {tile}
        </p>
      {/each}
    </div>
    <p class="text-gray-500" testid="tiles-created">
      Tiles created: {created}
    </p>
  </div>
</article>
