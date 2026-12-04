<script lang="ts">
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { getTimeline, hasTimeline } from "../context.svelte.ts";
  import { instantOf } from "../days.ts";
  import modifiers, { isSet } from "../modifiers.ts";
  import { formatTime, startTicks, ticking } from "../time.ts";

  const {
    datetime,
    date: dateStyle,
    time: timeStyle,
    monospaceddigit,
    testid,
    class: className,
    style,
    disabled,
    sn_style,
    sn_this,
    ...rest
  }: Record<string, unknown> & {
    class?: string;
    style?: string;
    testid?: string;
    sn_style?: unknown;
    sn_this?: ThisBinding;
  } = $props();

  const timeline = hasTimeline() ? getTimeline() : null;
  const drawn = new Date();
  let now = $state(drawn);

  const isTicking = $derived(
    typeof sn_style === "string" && ticking.has(sn_style),
  );
  const date = $derived(instantOf(datetime) ?? timeline?.date ?? drawn);
  const text = $derived(
    formatTime(date, now, {
      style: sn_style,
      date: dateStyle,
      time: timeStyle,
    }),
  );

  $effect(() => {
    if (!isTicking) return;
    return startTicks(1, (tick) => {
      now = tick;
    });
  });
</script>

<svelte:element
  this={"time"}
  {...rest}
  {@attach bindThis(sn_this)}
  datetime={date.toISOString()}
  class={["sn-time", className, { "sn-time-tabular": isSet(monospaceddigit) }]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}>{text}</svelte:element
>

<style>
  .sn-time-tabular {
    font-variant-numeric: tabular-nums;
  }
</style>
