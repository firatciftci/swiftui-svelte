<script lang="ts">
  import { drag } from "@sveltenative/swiftui/signals";

  const card = drag();
</script>

<txt testid="value">{card.translation.x}</txt>
<zstack testid="card" {@attach card} rotation={card.translation.x / 10}
></zstack>
