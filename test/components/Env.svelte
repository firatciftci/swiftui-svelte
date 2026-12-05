<script lang="ts">
  import { env } from "@sveltenative/core/env";
  import { effects } from "./state.svelte.ts";

  $effect(() => {
    effects.push(env.colorScheme);
  });

  $effect(() => {
    effects.push(`insets ${env.safeAreaInsets.top}`);
  });
</script>

<div class="flex flex-col items-center gap-0.5 w-fit">
  <p testid="scheme">{env.colorScheme}</p>
  <p testid="size">{env.dynamicTypeSize}</p>
  <p testid="insets">{env.safeAreaInsets.top},{env.safeAreaInsets.bottom}</p>
  <p testid="keyboard">{env.keyboardHeight}</p>
  <p testid="regions">
    {env.reservedRegions.map((region) => region.kind).join(",")}
  </p>
  <p testid="hinge">
    {env.hinge == null ? "none" : `${env.hinge.status} ${env.hinge.angle}`}
  </p>
  <p testid="custom">
    {env.custom.theme == null
      ? "none"
      : `${env.custom.theme.accent} ${env.custom.region}`}
  </p>
  {#if env.horizontalSizeClass === "regular"}
    <p testid="wide">wide</p>
  {/if}
</div>
