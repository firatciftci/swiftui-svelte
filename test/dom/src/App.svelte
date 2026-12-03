<script lang="ts">
  import { Router } from "@sveltenative/swiftui/kit";

  $effect(() => {
    document.documentElement.dataset.hydrated = "";
  });
</script>

<Router />
