<script lang="ts">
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
    format,
    ...rest
  }: Record<string, unknown> & {
    class?: string;
    style?: string;
    testid?: string;
    format?: unknown;
  } = $props();

  const timeline = hasTimeline() ? getTimeline() : null;
  const drawn = new Date();
  let now = $state(drawn);

  const isTicking = $derived(typeof format === "string" && ticking.has(format));
  const date = $derived(instantOf(datetime) ?? timeline?.date ?? drawn);
  const text = $derived(
    formatTime(date, now, { style: format, date: dateStyle, time: timeStyle }),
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
