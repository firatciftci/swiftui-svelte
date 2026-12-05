<script lang="ts">
  import { env } from "@sveltenative/core/env";
  import { language } from "./language.svelte";
  import { m } from "./paraglide/messages.js";
  import { isLocale } from "./paraglide/runtime.js";
  import { todos } from "./todos.svelte";

  const accents = ["blue", "orange", "green", "pink"] as const;

  let accent = $state<(typeof accents)[number]>("blue");
  let goal = $state(3);
  let reminds = $state(true);
  let reminderTime = $state("09:00");
  let repeat = $state<string | number>("daily");
  let volume = $state(0.6);
  let tone = $state<string | number>("chime");

  const done = $derived(todos.filter((todo) => todo.done).length);

  let formSize = $state("");
</script>

<sn-stack>
  <sn-screen title={m.settings_title()}>
    <form
      tint={accent}
      onresize={({ detail }) => {
        formSize = `${Math.round(detail.width)} × ${Math.round(detail.height)} pt`;
      }}
    >
      <sn-section header={m.language_header()} footer={m.language_footer()}>
        <label>
          {m.language_label()}
          <select
            variant="menu"
            bind:value={
              () => language.choice,
              (value) =>
                (language.choice =
                  typeof value === "string" && isLocale(value)
                    ? value
                    : "system")
            }
          >
            <option value="system">{m.language_system()}</option>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </label>
      </sn-section>

      <sn-section header={m.accent_header()}>
        <label>
          {m.accent_header()}
          <select
            variant="segmented"
            bind:value={
              () => accent,
              (value) =>
                (accent = accents.find((name) => name === value) ?? "blue")
            }
          >
            <option value="blue">{m.accent_blue()}</option>
            <option value="orange">{m.accent_orange()}</option>
            <option value="green">{m.accent_green()}</option>
            <option value="pink">{m.accent_pink()}</option>
          </select>
        </label>
      </sn-section>

      <sn-section header={m.goal_header()} footer={m.goal_footer()}>
        <label>
          {m.goal_count({ count: goal })}
          <input type="number" bind:value={goal} min={1} max={20} />
        </label>
        <progress value={done} max={goal}>
          <p>{m.goal_progress({ done: Math.min(done, goal), goal })}</p>
        </progress>
      </sn-section>

      <sn-section header={m.reminders_header()}>
        <label>
          <input type="checkbox" bind:checked={reminds} />
          <p>{m.remind_me()}</p>
        </label>
        {#if reminds}
          <label>
            {m.time()}
            <input type="time" bind:value={reminderTime} />
          </label>
          <label>
            {m.repeat()}
            <select variant="menu" bind:value={repeat}>
              <option value="daily">{m.repeat_daily()}</option>
              <option value="weekdays">{m.repeat_weekdays()}</option>
              <option value="weekends">{m.repeat_weekends()}</option>
            </select>
          </label>
        {/if}
      </sn-section>

      <sn-section header={m.sound_header()}>
        <div class="flex items-center gap-3 w-full">
          <sn-icon name="sf:speaker.fill" color="secondary" />
          <label class="flex-1">
            {m.volume()}
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              bind:value={volume}
            />
          </label>
          <sn-icon name="sf:speaker.wave.3.fill" color="secondary" />
        </div>
        <label>
          {m.tone()}
          <select variant="navigation" bind:value={tone}>
            <option value="chime" icon="sf:bell">{m.tone_chime()}</option>
            <option value="glass" icon="sf:wineglass">{m.tone_glass()}</option>
            <option value="pulse" icon="sf:waveform">{m.tone_pulse()}</option>
          </select>
        </label>
      </sn-section>

      <sn-section footer={m.device_footer()}>
        <header>
          <div class="flex items-center gap-1.5 w-fit">
            <sn-icon name="sf:iphone" />
            <p>{m.device_header()}</p>
          </div>
        </header>
        {@render row(m.appearance(), env.colorScheme)}
        {@render row(m.text_size(), env.dynamicTypeSize)}
        {@render row(m.locale(), env.locale)}
        {@render row(m.layout_direction(), env.layoutDirection)}
        {@render row(m.width(), env.horizontalSizeClass ?? "")}
        {#if env.hinge != null}
          {@render row(
            m.hinge(),
            `${env.hinge.status} ${Math.round(env.hinge.angle)}°`,
          )}
        {/if}
        {@render row(
          m.safe_area(),
          m.safe_area_value({
            top: Math.round(env.safeAreaInsets.top),
            bottom: Math.round(env.safeAreaInsets.bottom),
          }),
        )}
        {@render row(m.form_size(), formSize)}
      </sn-section>
    </form>
  </sn-screen>
</sn-stack>

{#snippet row(label: string, value: string)}
  <div class="flex items-center gap-2 w-full">
    <p>{label}</p>
    <div class="flex-1"></div>
    <p color="secondary">{value}</p>
  </div>
{/snippet}
