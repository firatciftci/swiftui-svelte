<script lang="ts">
  import { seen } from "./events.ts";

  const record = (event: Event): void => {
    seen.push(event);
  };
</script>

<probe testid="probe" color="red" onhover={record} />
