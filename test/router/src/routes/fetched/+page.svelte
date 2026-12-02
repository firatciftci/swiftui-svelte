<script lang="ts">
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<p testid="fetched">Fetched run {data.run}</p>
