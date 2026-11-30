<script lang="ts">
  import { useScreen } from "swiftui-svelte/kit";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const screen = useScreen();
  screen.title = "Moving";
</script>

<txt testid="moving">Moving run {data.run}</txt>
