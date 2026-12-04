<script lang="ts">
  import { env } from "@sveltenative/core/env";
</script>

<p>{env.viewportWidth > 500 ? "wide" : "narrow"}</p>
