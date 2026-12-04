<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { setTimeline } from "../context.svelte.ts";
  import modifiers, { isSet } from "../modifiers.ts";
  import { intervalOf, startTicks, tickOf } from "../time.ts";

  const {
    schedule,
    paused,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-timeline"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const interval = $derived(intervalOf(schedule));
  let date = $state(firstTick());

  function firstTick(): Date {
    const now = Date.now();
    return new Date(interval == null ? now : tickOf(now, interval));
  }

  setTimeline({
    get date() {
      return date;
    },
  });

  $effect(() => {
    if (isSet(paused)) return;
    return startTicks(interval, (tick) => {
      date = tick;
    });
  });
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-timeline", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
>
  {@render children?.()}
</div>

<style>
  .sn-timeline {
    display: contents;
  }
</style>
