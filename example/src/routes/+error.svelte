<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
</script>

<div class="flex flex-col items-center gap-0.5 size-full">
  <div class="flex-1"></div>
  <p font="largeTitle" weight="bold">{page.status}</p>
  <p color="secondary">{page.error?.message}</p>
  <button onclick={() => void goto("/")}>To-dos</button>
  <div class="flex-1"></div>
</div>
