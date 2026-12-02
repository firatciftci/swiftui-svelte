<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, tick, untrack } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { getRouteStack, hasRouteStack } from "../../kit/route-stack.ts";
  import { hasStack, setStack, StackModel } from "../context.svelte.ts";
  import { reconcile, register } from "../history.ts";

  let {
    path = $bindable(),
    onpop,
    onpathchange,
    class: className,
    style,
    children,
  }: NativeElements["sn-stack"] & { children?: Snippet } = $props();

  const id = $props.id();
  const route = !hasStack() && hasRouteStack() ? getRouteStack() : null;
  let element: HTMLDivElement | undefined = $state();

  function change(next: Array<string | number>): void {
    path = next;
    onpathchange?.(next);
  }

  const stack = new StackModel({
    isRouted: route != null,
    back: (depth) => {
      if (path != null) change(path.slice(0, depth));
      onpop?.(depth);
    },
    push: (value) => change([...(path ?? []), value]),
    urlAt: (depth) => route?.urlAt(depth),
  });
  setStack(stack);

  if (route == null && typeof window !== "undefined") {
    const owner = `stack:${id}`;
    onDestroy(
      register(owner, {
        depth: () => stack.depth,
        pop: (depth) => stack.back(depth),
      }),
    );
    $effect(() => {
      if (stack.depth >= 0) reconcile(owner);
    });
  }

  let shown = untrack(() => stack.depth);
  $effect(() => {
    const depth = stack.depth;
    if (depth === shown) return;
    shown = depth;
    const active = document.activeElement;
    const isInside =
      active == null ||
      active === document.body ||
      (element?.contains(active) ?? false);
    if (!isInside) return;
    void tick().then(() => stack.screens.at(-1)?.focus());
  });
</script>

<div
  bind:this={element}
  class={["sn-stack", className]}
  {style}
  data-routed={route == null ? undefined : ""}
>
  {@render children?.()}
</div>

<style>
  .sn-stack {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    block-size: 100%;
    overflow: hidden;
    background: var(--sn-grouped);
  }
</style>
