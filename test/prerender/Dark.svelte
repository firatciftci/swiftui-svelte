<script lang="ts">
  import { env } from "@sveltenative/core/env";
</script>

<p>{env.colorScheme === "dark" ? "Night" : "Day"}</p>
