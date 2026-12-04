<script lang="ts">
  import { platform } from "@sveltenative/core/platform";
  import type { UserPrefersMode } from "./state.svelte.ts";
  import {
    modeStorageKey as defaultStorageKey,
    userPrefersMode,
  } from "./state.svelte.ts";

  const {
    defaultMode = "system",
    modeStorageKey = defaultStorageKey,
  }: { defaultMode?: UserPrefersMode; modeStorageKey?: string } = $props();

  $effect.pre(() => {
    userPrefersMode.configure(modeStorageKey, defaultMode);
  });

  $effect(() => {
    const value = userPrefersMode.current;
    if (platform === "web") {
      const root = document.documentElement;
      root.classList.toggle("light", value === "light");
      root.classList.toggle("dark", value === "dark");
      return;
    }
    __nativeInvoke(0, "colorScheme", JSON.stringify({ value }));
  });
</script>
