<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
  const screen = useScreen();
  screen.title = "Moving";
</script>

<p testid="moving">Moving run {data.run}</p>
