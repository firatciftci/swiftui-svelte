<script module lang="ts">
  export const presentation = "sheet";
</script>

<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "About";
</script>

<p testid="about">About this app</p>
