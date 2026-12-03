<script lang="ts">
  import type { PageProps } from "./$types";

  const { params }: PageProps = $props();
</script>

<p testid="optional">Page {params.page ?? "1"}</p>
