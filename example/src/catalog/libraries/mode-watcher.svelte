<script lang="ts">
  import {
    mode,
    ModeWatcher,
    setMode,
    systemPrefersMode,
    userPrefersMode,
  } from "@sveltenative/core/mode-watcher";

  const options = [
    { value: "system", label: "System" },
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
  ] as const;
</script>

<ModeWatcher />

<div class="flex flex-col items-center gap-3 w-fit p-4">
  {#each options as option (option.value)}
    <button
      variant={userPrefersMode.current === option.value
        ? "prominent"
        : "bordered"}
      onclick={() => setMode(option.value)}
    >
      {option.label}
    </button>
  {/each}
  <p font="footnote" color="secondary">
    The app is showing {mode.current ?? "light"} mode.
  </p>
  <p font="footnote" color="secondary">
    The device is set to {systemPrefersMode.current ?? "light"} mode.
  </p>
</div>
