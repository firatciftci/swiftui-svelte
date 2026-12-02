<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";
</script>

<txt>{env.viewportWidth > 500 ? "wide" : "narrow"}</txt>
