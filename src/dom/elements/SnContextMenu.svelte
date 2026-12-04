<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import modifiers from "../modifiers.ts";

  const { children, ...rest }: { children?: Snippet } = $props();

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
    const prepare = (event: ToggleEvent): void => {
      if (event.newState !== "open") return;
      for (const item of menu.querySelectorAll("button, a[href]"))
        if (!item.hasAttribute("role")) item.setAttribute("role", "menuitem");
      for (const item of menu.querySelectorAll("hr"))
        item.setAttribute("role", "separator");
    };
    target.addEventListener("contextmenu", open);
    menu.addEventListener("click", close);
    menu.addEventListener("toggle", prepare);
    return () => {
      target.removeEventListener("contextmenu", open);
      menu.removeEventListener("click", close);
      menu.removeEventListener("toggle", prepare);
    };
  };
</script>

<div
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
