<script lang="ts">
  import type { Snippet } from "svelte";
  import { links } from "../native.ts";
  import { preload as load, navigate, resolveHref } from "./client.svelte.ts";

  const {
    href,
    replaceState = false,
    preload,
    children,
  }: {
    href: string;
    replaceState?: boolean;
    preload?: "viewport" | "hover";
    children: Snippet;
  } = $props();

  const target = $derived(resolveHref(href));

  function warm(): void {
    if (target != null) void load(target);
  }

  function open(): void {
    if (target == null) void links.open(href);
    else void navigate(target, "goto", { replaceState });
  }
</script>

<button
  a11ytraits="link"
  a11yremovetraits="button"
  onclick={open}
  onappear={preload === "viewport" ? warm : undefined}
  onhover={preload === "hover"
    ? (event) => {
        if (event.phase === "enter") warm();
      }
    : undefined}
>
  {@render children()}
</button>
