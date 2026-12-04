<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, tick } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { getRouteStack, hasRouteStack } from "../../kit/route-stack.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { hasStack, setStack, StackModel } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import { reconcile, register } from "../history.ts";
  import modifiers from "../modifiers.ts";

  let {
    path = $bindable(),
    onpop,
    onpathchange,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
  }: NativeElements["sn-stack"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLDivElement | undefined = $state();

  const id = $props.id();
  const route = !hasStack() && hasRouteStack() ? getRouteStack() : null;

  function change(next: Array<string | number>): void {
    path = next;
    emit(element, onpathchange, "pathchange", next);
  }

  const stack = new StackModel({
    back: (depth) => {
      if (path != null) change(path.slice(0, depth));
      emit(element, onpop, "pop", depth);
    },
    push: (value) => change([...(path ?? []), value]),
    urlAt: (depth) => route?.urlAt(depth),
    top: () => route?.depth ?? path?.length,
  });
  setStack(stack);

  if (route == null && typeof window !== "undefined") {
    const owner = `stack:${id}`;
    let trail: Array<string | number> = [];
    onDestroy(
      register(owner, {
        depth: () => stack.top,
        pop: (depth) => stack.back(depth),
        forward: (depth) => {
          if (path != null && trail.length >= depth)
            change(trail.slice(0, depth));
        },
      }),
    );
    $effect(() => {
      const current = path ?? [];
      if (
        current.length >= trail.length ||
        current.some((value, index) => value !== trail[index])
      )
        trail = [...current];
      if (stack.top >= 0) reconcile(owner);
    });
  }

  let shown: number | null = null;
  $effect(() => {
    const depth = stack.top;
    const previous = shown;
    shown = depth;
    if (previous == null || previous === depth) return;
    const active = document.activeElement;
    const isInside =
      active == null ||
      active === document.body ||
      (element?.contains(active) ?? false);
    if (!isInside) return;
    void tick().then(() => stack.screens[depth]?.focus());
  });
</script>

<div
  bind:this={element}
  {@attach bindThis(sn_this)}
  class={["sn-stack", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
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
