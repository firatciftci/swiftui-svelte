<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";

  const lift = $derived(-env.keyboardHeight / 2);
</script>

<vstack testid="sheet" offset={{ x: 0, y: lift }}>
  <txt>Sheet</txt>
</vstack>
