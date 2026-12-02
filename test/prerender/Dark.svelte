<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";
</script>

<txt>{env.colorScheme === "dark" ? "Night" : "Day"}</txt>
