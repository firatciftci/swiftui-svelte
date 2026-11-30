<script lang="ts">
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<txt testid="fetched">Fetched run {data.run}</txt>
