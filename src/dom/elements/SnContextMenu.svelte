<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";

  const {
    children,
    sn_this,
    ...rest
  }: { children?: Snippet; sn_this?: ThisBinding } = $props();

  const opensOnContextMenu: Attachment<HTMLDivElement> = (menu) => {
    const target = menu.parentElement;
    if (target == null) return;
    const open = (event: MouseEvent): void => {
      event.preventDefault();
      menu.style.left = `${String(event.clientX)}px`;
      menu.style.top = `${String(event.clientY)}px`;
      menu.showPopover();
    };
    const close = (): void => menu.hidePopover();
    target.addEventListener("contextmenu", open);
    menu.addEventListener("click", close);
    return () => {
      target.removeEventListener("contextmenu", open);
      menu.removeEventListener("click", close);
    };
  };
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  {@attach opensOnContextMenu}
  class="sn-context-menu"
  popover="auto"
  role="menu"
>
  {@render children?.()}
</div>

<style>
  .sn-context-menu {
    position: fixed;
    inset: auto;
    margin: 0;
    padding: 0.25rem;
    border: none;
    border-radius: var(--sn-radius);
    background: var(--sn-secondary-grouped);
    box-shadow: 0 0.5rem 2rem rgb(0 0 0 / 0.2);
  }

  .sn-context-menu:popover-open {
    display: flex;
    flex-direction: column;
  }
</style>
