<script lang="ts">
  import { goto } from "$app/navigation";
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Home";
</script>

<txt testid="home">Home</txt>
<button testid="open-item" onclick={() => void goto("/items/2")}>Open</button>
