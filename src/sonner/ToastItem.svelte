<script lang="ts">
  import type { Color } from "@sveltenative/core/elements";
  import type { IconName } from "@sveltenative/core/icons";
  import { env } from "@sveltenative/core/env";
  import { platform } from "@sveltenative/core/platform";
  import { withAnimation } from "@sveltenative/core/renderer";
  import type { Position, ToastT, ToastType } from "./types.ts";
  import { toastStore } from "./state.svelte.ts";

  const {
    toast,
    position,
    duration,
    closeButton,
    richColors,
    stackDepth = 0,
  }: {
    toast: ToastT;
    position: Position;
    duration: number;
    closeButton: boolean;
    richColors: boolean;
    stackDepth?: number;
  } = $props();

  const TINTS: Partial<Record<ToastType, Color>> = {
    success: "green",
    error: "red",
    warning: "orange",
    info: "blue",
  };
  const ICONS: Partial<Record<ToastType, IconName>> = {
    success: "sf:checkmark.circle.fill",
    error: "sf:xmark.octagon.fill",
    warning: "sf:exclamationmark.triangle.fill",
    info: "sf:info.circle.fill",
  };

  const isBottom = $derived(!position.startsWith("top"));
  const tint = $derived(richColors ? TINTS[toast.type] : undefined);
  const icon = $derived(ICONS[toast.type]);
  const hasClose = $derived(closeButton && toast.dismissible !== false);
  const CustomComponent = $derived(toast.component);
  const action = $derived(toast.action);
  const cancel = $derived(toast.cancel);
  const lifetime = $derived(
    toast.duration ??
      (toast.type === "loading" ? Number.POSITIVE_INFINITY : duration),
  );
  const stackShift = $derived((isBottom ? -1 : 1) * stackDepth * 10);
  const stackScale = $derived(1 - stackDepth * 0.05);

  let offset = $state({ x: 0, y: 0 });
  let isDragging = $state(false);
  let isLeaving = $state(false);
  let axis: "horizontal" | "vertical" | null = null;

  $effect(() => {
    if (toast.dismiss || isDragging || lifetime === Number.POSITIVE_INFINITY)
      return;
    const timer = setTimeout(() => {
      toast.onAutoClose?.(toast);
      toastStore.dismiss(toast.id);
    }, lifetime);
    return () => clearTimeout(timer);
  });

  function close(): void {
    toastStore.dismiss(toast.id);
  }

  function runAction(run: { onClick: () => void }): void {
    run.onClick();
    close();
  }

  function towardEdge(value: number): number {
    return isBottom ? Math.max(value, 0) : Math.min(value, 0);
  }

  let dragStart: { x: number; y: number } | null = null;
  let lastMove = { x: 0, y: 0, time: 0 };
  let speed = 0;

  function onPointerDown(event: PointerEvent): void {
    dragStart = { x: event.clientX, y: event.clientY };
    lastMove = { ...dragStart, time: event.timeStamp };
    speed = 0;
  }

  function onPointerMove(event: PointerEvent): void {
    if (dragStart == null) return;
    const elapsed = event.timeStamp - lastMove.time;
    if (elapsed > 0)
      speed =
        (Math.hypot(event.clientX - lastMove.x, event.clientY - lastMove.y) /
          elapsed) *
        1000;
    lastMove = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    const translation = {
      x: event.clientX - dragStart.x,
      y: event.clientY - dragStart.y,
    };
    isDragging = true;
    axis ??=
      Math.abs(translation.x) > Math.abs(translation.y)
        ? "horizontal"
        : "vertical";
    offset =
      axis === "horizontal"
        ? { x: translation.x, y: 0 }
        : { x: 0, y: towardEdge(translation.y) };
  }

  function onPointerUp(): void {
    dragStart = null;
    const lockedAxis = axis;
    const distance = Math.hypot(offset.x, offset.y);
    axis = null;
    isDragging = false;

    if (distance < 45 && speed <= 110) {
      withAnimation(() => (offset = { x: 0, y: 0 }), {
        type: "spring",
        duration: 300,
      });
      return;
    }

    withAnimation(
      () => {
        offset =
          lockedAxis === "horizontal"
            ? { x: Math.sign(offset.x) * 300, y: 0 }
            : { x: 0, y: isBottom ? 120 : -120 };
        isLeaving = true;
      },
      { type: "easeOut", duration: 200 },
    );
    setTimeout(close, 200);
  }
</script>

{#snippet content()}
  <hstack
    spacing={10}
    padding={{ leading: 16, trailing: hasClose ? 8 : 16, top: 12, bottom: 12 }}
    minheight={44}
    maxwidth={400}
    color={tint == null ? undefined : "white"}
  >
    {#if toast.type === "loading"}
      <progress></progress>
    {:else if icon != null}
      <sn-icon name={icon} font="title3"></sn-icon>
    {/if}
    <vstack alignment="leading" spacing={2}>
      {#if toast.title != null}
        <p font="subheadline" weight="semibold">{toast.title}</p>
      {/if}
      {#if toast.description != null}
        <p font="footnote">{toast.description}</p>
      {/if}
    </vstack>
    <div style="flex:1 1 0%"></div>
    {#if action != null}
      <button variant="borderless" onclick={() => runAction(action)}>
        {action.label}
      </button>
    {/if}
    {#if cancel != null}
      <button variant="borderless" onclick={() => runAction(cancel)}>
        {cancel.label}
      </button>
    {/if}
    {#if hasClose}
      <button variant="plain" onclick={close}>
        <sn-icon name="sf:xmark" font="footnote" weight="semibold"></sn-icon>
      </button>
    {/if}
  </hstack>
{/snippet}

{#snippet card()}
  <hstack {offset} opacity={isLeaving ? 0 : 1}>
    {#if CustomComponent != null}
      <CustomComponent {...toast.componentProps} closeToast={close} />
    {:else}
      <hstack
        radius={16}
        shadow={{ radius: 12, y: 4 }}
        background={tint ?? "systemBackground"}
      >
        {#if platform === "ios"}
          <hstack
            opacity={stackDepth > 0 ? 0 : 1}
            ios:glass-effect={env.liquidGlass ? { tint, shape: 16 } : undefined}
            background={env.liquidGlass ? undefined : "regularMaterial"}
          >
            {@render content()}
          </hstack>
        {:else}
          <hstack opacity={stackDepth > 0 ? 0 : 1} background="regularMaterial">
            {@render content()}
          </hstack>
        {/if}
      </hstack>
    {/if}
  </hstack>
{/snippet}

<hstack
  style="grid-row-start:1;grid-column-start:1"
  transition={[{ move: isBottom ? "bottom" : "top" }, "opacity"]}
  animation={{ type: "easeInOut", duration: 250 }}
  offset={{ x: 0, y: stackShift }}
  scale={stackScale}
  scaleanchor={isBottom ? "bottom" : "top"}
>
  {#if platform === "ios"}
    <hstack
      onpointerdown={toast.dismissible === false ? undefined : onPointerDown}
      onpointermove={toast.dismissible === false ? undefined : onPointerMove}
      onpointerup={toast.dismissible === false ? undefined : onPointerUp}
      ios:drag-distance={4}
    >
      {@render card()}
    </hstack>
  {:else}
    <hstack
      onpointerdown={toast.dismissible === false ? undefined : onPointerDown}
      onpointermove={toast.dismissible === false ? undefined : onPointerMove}
      onpointerup={toast.dismissible === false ? undefined : onPointerUp}
    >
      {@render card()}
    </hstack>
  {/if}
</hstack>
