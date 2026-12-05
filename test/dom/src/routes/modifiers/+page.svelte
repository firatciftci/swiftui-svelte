<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";

  const screen = useScreen();
  screen.title = "Modifiers";

  let on = $state(false);
  let isLocked = $state(true);
  let follows = $state(0);
  let presses = $state(0);
</script>

<button testid="toggle" type="button" onclick={() => (on = !on)}>Toggle</button>

<div testid="static-padding" padding>Padding</div>
<div testid="static-frame" width={120} height={40}>Frame</div>
<p testid="static-colors" color="red" background="secondarySystemBackground">
  Colors
</p>
<div testid="static-opacity" opacity={0.5}>Opacity</div>
<div testid="static-radius" radius={12} background="blue">Radius</div>
<div testid="static-shadow" shadow={{ radius: 6, y: 2 }}>Shadow</div>
<div testid="static-offset" offset={{ x: 10, y: 5 }}>Offset</div>
<div testid="static-hidden" hidden>Hidden</div>
<div testid="static-disabled" disabled>
  <button type="button">Inside</button>
</div>

<div testid="dynamic-padding" padding={on ? 24 : 8}>Padding</div>
<div testid="dynamic-frame" width={on ? 200 : 100}>Frame</div>
<p testid="dynamic-colors" color={on ? "blue" : "green"}>Colors</p>
<div testid="dynamic-opacity" opacity={on ? 0.25 : 1}>Opacity</div>
<div testid="dynamic-radius" radius={on ? 20 : 4}>Radius</div>
<div testid="dynamic-shadow" shadow={on ? 10 : false}>Shadow</div>
<div testid="dynamic-offset" offset={{ x: on ? 30 : 0, y: 0 }}>Offset</div>
<div testid="dynamic-hidden" hidden={on}>Hidden</div>
<div testid="dynamic-disabled" disabled={on}>
  <button type="button">Inside</button>
</div>

<sn-link testid="disabled-link" disabled onclick={() => (follows += 1)}>
  Disabled link
</sn-link>
<p testid="follows">Follows: {follows}</p>

<button testid="lock" type="button" onclick={() => (isLocked = !isLocked)}>
  Lock
</button>
<input testid="before-locked" aria-label="Before" />
<div
  class="flex flex-col items-center gap-0.5"
  testid="locked-stack"
  disabled={isLocked}
>
  <input testid="locked-input" aria-label="Stack field" />
  <button testid="locked-button" type="button" onclick={() => (presses += 1)}>
    Press
  </button>
  <a testid="locked-link" href="/settings">Settings</a>
</div>
<div testid="locked-box" disabled={isLocked}>
  <input testid="locked-box-input" aria-label="Box field" />
  <a testid="locked-box-link" href="/settings" focusable>Settings</a>
</div>
<input testid="after-locked" aria-label="After" />
<p testid="presses">Presses: {presses}</p>
