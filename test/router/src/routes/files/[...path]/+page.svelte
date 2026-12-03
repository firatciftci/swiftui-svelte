<script lang="ts">
  import type { PageProps } from "./$types";

  const { params }: PageProps = $props();
</script>

<p testid="files">{params.path}</p>
