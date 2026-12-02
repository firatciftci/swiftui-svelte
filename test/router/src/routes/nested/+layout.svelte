<script lang="ts">
  import type { LayoutProps } from "./$types";

  const { children }: LayoutProps = $props();
</script>

<p testid="nested-layout">Nested layout</p>
{@render children()}
