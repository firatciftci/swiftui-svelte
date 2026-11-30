<script module lang="ts">
  export const presentation = "sheet";
</script>

<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Help";
</script>

<txt testid="help">Help</txt>
