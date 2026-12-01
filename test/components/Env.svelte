<script lang="ts">
  import { env } from "@sveltenative/swiftui/env";
  import { effects } from "./state.svelte.ts";

  $effect(() => {
    effects.push(env.colorScheme);
  });

  $effect(() => {
    effects.push(`insets ${env.safeAreaInsets.top}`);
  });
</script>

<vstack>
  <txt testid="scheme">{env.colorScheme}</txt>
  <txt testid="size">{env.dynamicTypeSize}</txt>
  <txt testid="insets">{env.safeAreaInsets.top},{env.safeAreaInsets.bottom}</txt
  >
  <txt testid="keyboard">{env.keyboardHeight}</txt>
  <txt testid="regions"
    >{env.reservedRegions.map((region) => region.kind).join(",")}</txt
  >
  <txt testid="hinge"
    >{env.hinge == null
      ? "none"
      : `${env.hinge.status} ${env.hinge.angle}`}</txt
  >
  <txt testid="custom"
    >{env.custom.theme == null
      ? "none"
      : `${env.custom.theme.accent} ${env.custom.region}`}</txt
  >
  {#if env.horizontalSizeClass === "regular"}
    <txt testid="wide">wide</txt>
  {/if}
</vstack>
