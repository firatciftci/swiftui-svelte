<script lang="ts">
  import { untrack } from "svelte";
  import { on } from "svelte/events";
  import { env } from "@sveltenative/swiftui/env";

  type Handler = (event: Event) => void;
  type KeyHandler = (event: KeyboardEvent) => void;

  let {
    innerWidth = $bindable(),
    innerHeight = $bindable(),
    online = $bindable(),
    devicePixelRatio = $bindable(),
    onresize,
    onkeydown,
    onkeyup,
  }: {
    innerWidth?: number;
    innerHeight?: number;
    online?: boolean;
    devicePixelRatio?: number;
    onresize?: Handler;
    onkeydown?: KeyHandler;
    onkeyup?: KeyHandler;
  } = $props();

  $effect.pre(() => {
    innerWidth = env.viewportWidth;
  });
  $effect.pre(() => {
    innerHeight = env.viewportHeight;
  });
  $effect.pre(() => {
    online = env.onLine;
  });
  $effect.pre(() => {
    devicePixelRatio = env.pixelRatio;
  });

  let size = "";
  $effect(() => {
    const next = `${String(env.viewportWidth)}x${String(env.viewportHeight)}`;
    if (size !== "" && next !== size)
      untrack(() => onresize?.(new Event("resize")));
    size = next;
  });
  $effect(() =>
    onkeydown == null ? undefined : on(window, "keydown", onkeydown),
  );
  $effect(() => (onkeyup == null ? undefined : on(window, "keyup", onkeyup)));
</script>
