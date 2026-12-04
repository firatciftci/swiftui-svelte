<script lang="ts">
  import { page } from "$app/state";
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Sign in";
</script>

<p testid="login">Sign in as {page.data.user ?? "nobody"}</p>
