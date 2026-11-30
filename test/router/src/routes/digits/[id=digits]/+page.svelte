<script lang="ts">
  import type { PageProps } from "./$types";

  const { params }: PageProps = $props();
  const id: `${number}` = $derived(params.id);
</script>

<txt testid="digits">Digits {id}</txt>
