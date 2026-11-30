<script lang="ts">
  import type { PageProps } from "./$types";

  const { params }: PageProps = $props();
</script>

<txt testid="optional">Page {params.page ?? "1"}</txt>
