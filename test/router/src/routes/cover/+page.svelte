<script module lang="ts">
  export const presentation = "fullScreen";
</script>

<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Cover";
</script>

<txt testid="cover">Cover</txt>
