<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { hasMenu, setMenu } from "../context.svelte.ts";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    symbol,
    variant = "automatic",
    onprimaryaction,
    class: className,
    style,
    children,
    sn_label,
  }: NativeElements["sn-menu"] & {
    children?: Snippet;
    sn_label?: Snippet;
  } = $props();

  const id = $props.id();
  const isSubmenu = hasMenu();
  setMenu({ isMenu: true });

  let trigger: HTMLButtonElement | undefined = $state();
  let menu: HTMLDivElement | undefined = $state();
  let isOpen = $state(false);
  let pending: "first" | "last" | null = null;

  const itemRoles = new Set(["menuitem", "menuitemcheckbox", "menuitemradio"]);

  function owned(element: Element): boolean {
    return element.closest('[role="menu"]') === menu;
  }

  function prepare(): void {
    if (menu == null) return;
    for (const element of menu.querySelectorAll("button, a[href]")) {
      if (!owned(element)) continue;
      if (!element.hasAttribute("role"))
        element.setAttribute("role", "menuitem");
      element.setAttribute("tabindex", "-1");
    }
    for (const element of menu.querySelectorAll("li")) {
      if (owned(element)) element.setAttribute("role", "none");
    }
    for (const element of menu.querySelectorAll("hr")) {
      if (owned(element)) element.setAttribute("role", "separator");
    }
  }

  function items(): Array<HTMLElement> {
    if (menu == null) return [];
    return [...menu.querySelectorAll<HTMLElement>("[role]")].filter(
      (element) =>
        itemRoles.has(element.getAttribute("role") ?? "") &&
        owned(element) &&
        !element.matches(":disabled, [aria-disabled='true']"),
    );
  }

  function focusItem(index: number): void {
    const list = items();
    if (list.length === 0) return;
    list[(index + list.length) % list.length]?.focus();
  }

  function place(): void {
    if (trigger == null || menu == null) return;
    const anchor = trigger.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const isRTL = getComputedStyle(trigger).direction === "rtl";
    const room = innerHeight - anchor.bottom;
    const top =
      room < height + 8 && anchor.top > room
        ? Math.max(8, anchor.top - height - 4)
        : anchor.bottom + 4;
    const start = isRTL ? anchor.right - width : anchor.left;
    const left = Math.min(Math.max(8, start), innerWidth - width - 8);
    menu.style.top = `${String(top)}px`;
    menu.style.left = `${String(left)}px`;
  }

  function open(focus: "first" | "last"): void {
    pending = focus;
    if (menu?.matches(":popover-open") === true) {
      focusItem(focus === "first" ? 0 : -1);
      return;
    }
    menu?.showPopover();
  }

  function close(): void {
    if (menu?.matches(":popover-open") === true) menu.hidePopover();
    trigger?.focus();
  }

  function ontoggle(event: ToggleEvent): void {
    isOpen = event.newState === "open";
    if (!isOpen) {
      if (menu?.contains(document.activeElement) === true) trigger?.focus();
      return;
    }
    prepare();
    place();
    focusItem(pending === "last" ? -1 : 0);
    pending = null;
  }

  function onTriggerKey(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") open("first");
    else if (event.key === "ArrowUp") open("last");
    else return;
    event.preventDefault();
  }

  function onMenuKey(event: KeyboardEvent): void {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    switch (event.key) {
      case "ArrowDown":
        focusItem(index + 1);
        break;
      case "ArrowUp":
        focusItem(index === -1 ? -1 : index - 1);
        break;
      case "Home":
        focusItem(0);
        break;
      case "End":
        focusItem(-1);
        break;
      case "Escape":
        close();
        break;
      case "Tab":
        menu?.hidePopover();
        return;
      default: {
        if (event.key.length !== 1 || event.altKey || event.metaKey) return;
        const key = event.key.toLocaleLowerCase();
        const order = [...list.slice(index + 1), ...list.slice(0, index + 1)];
        const match = order.find((item) =>
          (item.textContent ?? "").trim().toLocaleLowerCase().startsWith(key),
        );
        if (match == null) return;
        match.focus();
      }
    }
    event.preventDefault();
    event.stopPropagation();
  }

  function onMenuClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    const item = event.target.closest("[role]");
    if (item == null || !owned(item)) return;
    if (!itemRoles.has(item.getAttribute("role") ?? "")) return;
    if (item.getAttribute("aria-haspopup") === "menu") return;
    close();
  }
</script>

<div class={["sn-menu", className]} {style} data-variant={variant}>
  <button
    bind:this={trigger}
    type="button"
    class="sn-menu-trigger"
    id="{id}-trigger"
    aria-haspopup="menu"
    aria-expanded={isOpen}
    aria-controls="{id}-menu"
    popovertarget={onprimaryaction == null ? `${id}-menu` : undefined}
    onclick={onprimaryaction}
    oncontextmenu={onprimaryaction == null
      ? undefined
      : (event) => {
          event.preventDefault();
          open("first");
        }}
    onkeydown={onTriggerKey}
  >
    {#if sn_label != null}
      {@render sn_label()}
    {:else}
      {#if symbol != null}<SnIcon name={symbol} />{/if}
      {#if title != null}<span
          class={{
            "sn-visually-hidden":
              symbol != null && variant === "automatic" && !isSubmenu,
          }}>{title}</span
        >{/if}
    {/if}
  </button>
  <div
    bind:this={menu}
    class="sn-menu-popover"
    id="{id}-menu"
    role="menu"
    aria-labelledby="{id}-trigger"
    popover="auto"
    tabindex="-1"
    {ontoggle}
    onkeydown={onMenuKey}
    onclick={onMenuClick}
  >
    {@render children?.()}
  </div>
</div>

<style>
  .sn-menu {
    display: inline-flex;
  }

  .sn-menu-trigger {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
  }

  .sn-menu[data-variant="button"] .sn-menu-trigger {
    padding: 0.375rem 0.875rem;
    border-radius: 999px;
    background: var(--sn-fill);
  }

  .sn-menu-popover {
    position: fixed;
    inset: auto;
    margin: 0;
    min-inline-size: 14rem;
    max-inline-size: min(20rem, calc(100vw - 1rem));
    max-block-size: calc(100dvh - 1rem);
    overflow-y: auto;
    padding: 0.375rem 0;
    border: 0;
    border-radius: 0.875rem;
    background: var(--sn-secondary-grouped);
    color: var(--sn-label);
    box-shadow:
      0 0.75rem 2rem rgb(0 0 0 / 0.2),
      0 0 0 0.5px var(--sn-separator);
  }

  .sn-menu-popover :global([role="menuitem"]),
  .sn-menu-popover :global([role="menuitemcheckbox"]),
  .sn-menu-popover :global([role="menuitemradio"]) {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    inline-size: 100%;
    padding: 0.625rem 1rem;
    box-sizing: border-box;
    text-align: start;
    color: var(--sn-label);
  }

  .sn-menu-popover :global([role="menuitem"]:focus) {
    outline: none;
    background: var(--sn-fill);
  }

  .sn-menu-popover :global([role="separator"]) {
    margin: 0.25rem 0;
    border: 0;
    border-block-start: 0.5px solid var(--sn-separator);
  }
</style>
