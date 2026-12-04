<script lang="ts">
  import { mode, ModeWatcher, setMode } from "@sveltenative/core/mode-watcher";
</script>

<ModeWatcher />
<button testid="dark" onclick={() => setMode("dark")}>Dark</button>
<button testid="light" onclick={() => setMode("light")}>Light</button>
<p testid="mode">{mode.current}</p>
