<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    kind,
    presented = $bindable(true),
    onpresentedchange,
    dismissible = true,
    children,
  }: {
    kind: "sheet" | "full-screen";
    presented?: boolean;
    onpresentedchange?: (presented: boolean) => void;
    dismissible?: boolean;
    children?: Snippet;
  } = $props();

  function dismiss(): void {
    presented = false;
    onpresentedchange?.(false);
  }
</script>

{#if presented}
  <dialog
    class="sn-presentation"
    {...{ presentation: kind }}
    open
    oncancel={(event) => {
      if (!dismissible) event.preventDefault();
    }}
    onclose={dismiss}
  >
    {@render children?.()}
  </dialog>
{/if}
