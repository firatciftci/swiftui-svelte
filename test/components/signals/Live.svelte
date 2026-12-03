<script lang="ts">
  import { drag } from "@sveltenative/swiftui/signals";

  const card = drag();
</script>

<p testid="value">{card.translation.x}</p>
<zstack testid="card" {@attach card} rotation={card.translation.x / 10}
></zstack>
