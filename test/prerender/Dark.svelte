<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";
</script>

<p>{env.colorScheme === "dark" ? "Night" : "Day"}</p>
