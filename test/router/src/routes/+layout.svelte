<script lang="ts">
  import type { LayoutProps } from "./$types";

  const { children }: LayoutProps = $props();
</script>

<p testid="root-layout">Root layout</p>
{@render children()}
