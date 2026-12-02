<script lang="ts">
  import { page } from "$app/state";
</script>

<p testid="root-error">{page.status} {page.error?.message}</p>
