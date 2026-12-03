<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Settings";

  let name = $state("");
</script>

<label>Name <input testid="name" bind:value={name} /></label>
<p testid="echo">Hello, {name}</p>
