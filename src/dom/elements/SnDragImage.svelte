<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";

  let {
    children,
    element = $bindable(),
  }: { children?: Snippet; element?: HTMLElement } = $props();

  const imagesTheDrag: Attachment<HTMLDivElement> = (image) => {
    const target = image.parentElement;
    if (target == null) return;
    const start = (event: DragEvent): void =>
      event.dataTransfer?.setDragImage(image, 0, 0);
    target.addEventListener("dragstart", start);
    return () => target.removeEventListener("dragstart", start);
  };
</script>

<div
  bind:this={element}
  {@attach imagesTheDrag}
  class="sn-drag-image"
  aria-hidden="true"
>
  {@render children?.()}
</div>

<style>
  .sn-drag-image {
    position: fixed;
    top: -10000px;
    left: -10000px;
  }
</style>
