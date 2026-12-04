<script lang="ts">
  import type { Snippet } from "svelte";
  import { tick, untrack } from "svelte";
  import type { DetailHandler, NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import type { Day } from "../days.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import {
    addDays,
    addMonths,
    boundOf,
    clampDay,
    compareDays,
    daysOf,
    dayString,
    firstWeekday,
    localDay,
    monthGrid,
    toggled,
    utcFormat,
    weekdayOf,
  } from "../days.ts";
  import { emit } from "../events.ts";
  import modifiers, { isSet } from "../modifiers.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  let {
    min,
    max,
    multiple,
    value = $bindable(),
    onchange,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: Omit<
    NativeElements["sn-date-picker"],
    "multiple" | "value" | "bind:value" | "onchange"
  > & {
    multiple?: boolean;
    value?: unknown;
    onchange?: DetailHandler<string> | DetailHandler<Array<string>>;
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLDivElement | undefined = $state();
  let grid: HTMLTableElement | undefined = $state();

  const id = $props.id();
  const locale = new Intl.DateTimeFormat().resolvedOptions().locale;
  const weekStart = firstWeekday(locale);
  const today = localDay(new Date());
  const monthTitle = utcFormat({ month: "long", year: "numeric" });
  const fullDate = utcFormat({ dateStyle: "full" });
  const shortWeekday = utcFormat({ weekday: "short" });
  const longWeekday = utcFormat({ weekday: "long" });
  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const day = { year: 2023, month: 1, day: 1 + ((weekStart + index) % 7) };
    return { short: shortWeekday(day), long: longWeekday(day) };
  });

  const isMultiple = $derived(isSet(multiple));
  const lower = $derived(boundOf(min));
  const upper = $derived.by(() => {
    const bound = boundOf(max);
    return bound != null && lower != null && compareDays(bound, lower) < 0
      ? lower
      : bound;
  });
  const selected = $derived(daysOf(value, isMultiple));
  const chosen = $derived(new Set(selected.map(dayString)));

  let emitted: string | undefined;
  let held: Day | undefined;
  let cursor = $derived.by(() => {
    const key = JSON.stringify(value ?? null);
    return untrack(() => {
      if (key === emitted && held != null) return held;
      emitted = undefined;
      return selected[0] ?? today;
    });
  });
  const active = $derived(clampDay(cursor, lower, upper));
  const weeks = $derived(monthGrid(active.year, active.month, weekStart));
  const previous = $derived(
    lower == null ||
      compareDays(addDays({ ...active, day: 1 }, -1), lower) >= 0,
  );
  const next = $derived(
    upper == null ||
      compareDays(addMonths({ ...active, day: 1 }, 1), upper) <= 0,
  );

  function isSelectable(day: Day): boolean {
    return (
      (lower == null || compareDays(day, lower) >= 0) &&
      (upper == null || compareDays(day, upper) <= 0)
    );
  }

  function move(day: Day): void {
    cursor = clampDay(day, lower, upper);
    held = cursor;
  }

  async function focusActive(): Promise<void> {
    await tick();
    grid?.querySelector<HTMLElement>('td[tabindex="0"]')?.focus();
  }

  function pick(day: Day): void {
    if (isSet(disabled) || !isSelectable(day)) return;
    move(day);
    const text = dayString(day);
    if (!isMultiple) {
      if (value === text) return;
      emitted = JSON.stringify(text);
      value = text;
      emit(
        element,
        onchange as DetailHandler<string> | undefined,
        "change",
        text,
      );
      return;
    }
    const list = toggled(chosen, text);
    emitted = JSON.stringify(list);
    value = list;
    emit(
      element,
      onchange as DetailHandler<Array<string>> | undefined,
      "change",
      list,
    );
  }

  function target(event: KeyboardEvent): Day | null {
    const forward = grid?.matches(":dir(rtl)") === true ? -1 : 1;
    const column = (weekdayOf(active) - weekStart + 7) % 7;
    switch (event.key) {
      case "ArrowRight": {
        return addDays(active, forward);
      }
      case "ArrowLeft": {
        return addDays(active, -forward);
      }
      case "ArrowDown": {
        return addDays(active, 7);
      }
      case "ArrowUp": {
        return addDays(active, -7);
      }
      case "Home": {
        return addDays(active, -column);
      }
      case "End": {
        return addDays(active, 6 - column);
      }
      case "PageUp": {
        return addMonths(active, event.shiftKey ? -12 : -1);
      }
      case "PageDown": {
        return addMonths(active, event.shiftKey ? 12 : 1);
      }
      default: {
        return null;
      }
    }
  }

  function keydown(event: KeyboardEvent): void {
    if (
      isSet(disabled) ||
      !(event.target instanceof HTMLTableCellElement) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      pick(active);
      return;
    }
    const day = target(event);
    if (day == null) return;
    event.preventDefault();
    move(day);
    void focusActive();
  }
</script>

<div
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-date-picker", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-testid={testid}
  role="group"
  aria-labelledby={children == null ? undefined : `${id}-label`}
>
  {#if children != null}
    <div id="{id}-label" class="sn-visually-hidden">{@render children()}</div>
  {/if}
  <div class="sn-date-picker-header">
    <span id="{id}-month" class="sn-date-picker-month" aria-live="polite"
      >{monthTitle(active)}</span
    >
    <button
      type="button"
      aria-label={strings.previousMonth}
      disabled={!previous}
      onclick={() => move(addMonths(active, -1))}
    >
      <Glyph name="back" />
    </button>
    <button
      type="button"
      aria-label={strings.nextMonth}
      disabled={!next}
      onclick={() => move(addMonths(active, 1))}
    >
      <Glyph name="forward" />
    </button>
  </div>
  <table
    bind:this={grid}
    role="grid"
    aria-labelledby="{id}-month"
    aria-multiselectable={isMultiple ? "true" : undefined}
    onkeydown={keydown}
  >
    <thead>
      <tr>
        {#each weekdays as weekday, index (index)}
          <th scope="col" abbr={weekday.long}>{weekday.short}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each weeks as week, row (row)}
        <tr>
          {#each week as day, column (column)}
            {const text = $derived(day == null ? undefined : dayString(day))}
            {const isActive = $derived(
              day != null && compareDays(day, active) === 0,
            )}
            <td
              tabindex={day == null ? undefined : isActive ? 0 : -1}
              data-day={text}
              aria-label={day == null ? undefined : fullDate(day)}
              aria-selected={text != null && chosen.has(text)
                ? "true"
                : undefined}
              aria-disabled={day == null || isSelectable(day)
                ? undefined
                : "true"}
              aria-current={day != null && compareDays(day, today) === 0
                ? "date"
                : undefined}
              onclick={() => {
                if (day != null) pick(day);
              }}>{day?.day}</td
            >
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .sn-date-picker {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    inline-size: min(100%, 22rem);
  }

  .sn-date-picker-header {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .sn-date-picker-month {
    flex: 1;
    font-weight: 600;
  }

  .sn-date-picker-header button {
    display: inline-flex;
    padding: 0.375rem;
    border-radius: 50%;
    color: var(--sn-tint);
  }

  .sn-date-picker-header button:disabled {
    color: var(--sn-secondary-label);
    opacity: 0.4;
  }

  table {
    inline-size: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    text-align: center;
  }

  th {
    padding-block: 0.25rem;
    font-size: 0.8125rem;
    font-weight: 600;
    text-transform: uppercase;
    color: var(--sn-secondary-label);
  }

  td {
    block-size: 2.5rem;
    border-radius: 50%;
    font-variant-numeric: tabular-nums;
    cursor: default;
  }

  td[data-day] {
    cursor: pointer;
  }

  td[aria-current="date"] {
    color: var(--sn-tint);
    font-weight: 600;
  }

  td[aria-selected="true"] {
    background: var(--sn-tint);
    color: white;
    font-weight: 600;
  }

  td[aria-disabled="true"] {
    color: var(--sn-secondary-label);
    opacity: 0.4;
    cursor: default;
  }

  td:focus-visible {
    outline: 2px solid var(--sn-tint);
    outline-offset: -2px;
  }
</style>
