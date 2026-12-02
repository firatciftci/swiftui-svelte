<script lang="ts">
  import type { LayoutProps } from "./$types";

  const { children }: LayoutProps = $props();
</script>

<p testid="static-layout">Static layout</p>
{@render children()}
