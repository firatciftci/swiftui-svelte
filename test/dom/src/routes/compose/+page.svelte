<script lang="ts" module>
  export const presentation = "sheet";
</script>

<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Compose";
</script>

<p testid="compose-body">New message</p>
