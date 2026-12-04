<script lang="ts">
  import { drag } from "@sveltenative/core/signals";

  const card = drag();
</script>

<p testid="value">{card.translation.x}</p>
<div testid="card" {@attach card} rotation={card.translation.x / 10}></div>
