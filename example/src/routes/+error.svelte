<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
</script>

<vstack>
  <spacer />
  <p font="largeTitle" weight="bold">{page.status}</p>
  <p color="secondary">{page.error?.message}</p>
  <button onclick={() => void goto("/")}>To-dos</button>
  <spacer />
</vstack>
