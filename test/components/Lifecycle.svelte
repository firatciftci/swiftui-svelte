<script lang="ts">
  import { log } from "./lifecycle.ts";
</script>

<vstack
  testid="page"
  onappear={() => log.push("appear")}
  ondisappear={() => log.push("disappear")}
/>
