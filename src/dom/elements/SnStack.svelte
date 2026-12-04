<script lang="ts">
  import type { Snippet } from "svelte";
  import { onDestroy, tick, untrack } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import type { Below, ScreenHandle } from "../context.svelte.ts";
  import { getRouteStack, hasRouteStack } from "../../kit/route-stack.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import {
    columnStyle,
    getScreen,
    hasScreen,
    hasStack,
    setStack,
    SplitModel,
    StackModel,
    stackOf,
  } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import { reconcile, register } from "../history.ts";
  import modifiers from "../modifiers.ts";

  let {
    path = $bindable(),
    onpop,
    onpathchange,
    columnwidth,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    sn_column,
    ...rest
  }: NativeElements["sn-stack"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
    sn_column?: number;
  } = $props();

  let element: HTMLDivElement | undefined = $state();

  const id = $props.id();
  const route = !hasStack() && hasRouteStack() ? getRouteStack() : null;
  const outer = stackOf();
  const split =
    outer instanceof SplitModel && !(hasScreen() && getScreen().isColumn)
      ? outer
      : null;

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
    below,
  });
  setStack(stack);

  const handle: ScreenHandle = {
    get title() {
      return stack.screens[stack.top]?.title ?? "";
    },
    get column() {
      return sn_column;
    },
    focus: () => stack.screens[stack.top]?.focus(),
  };
  if (split != null) onDestroy(split.add(handle));

  function below(): Below | null {
    const column = split?.depthOf(handle) ?? 0;
    if (split == null || column < 1) return null;
    return {
      title: split.at(column - 1)?.title ?? "",
      back: () => split.back(column - 1),
    };
  }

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
  {...modifiers.forwarded(rest)}
  class={["sn-stack", className]}
  style={split == null ? style : columnStyle(columnwidth, style)}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
  role={split?.landmark(split.depthOf(handle))}
  {@attach (node) => untrack(() => split?.place(handle, node))}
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
