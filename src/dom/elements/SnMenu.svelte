<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { hasMenu, setMenu } from "../context.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers from "../modifiers.ts";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    icon,
    variant = "automatic",
    onprimaryaction,
    testid,
    class: className,
    style,
    disabled,
    children,
    label,
    ...rest
  }: NativeElements["sn-menu"] & {
    children?: Snippet;
    label?: Snippet;
  } = $props();

  const id = $props.id();
  const anchor = `--sn-menu-${id}`;
  const isSubmenu = hasMenu();
  setMenu(true);

  const itemSelector =
    '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

  let element: HTMLDivElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();
  let menu: HTMLDivElement | undefined = $state();
  let isOpen = $state(false);
  let entry: "first" | "last" = "first";

  function owned(element: Element): boolean {
    return element.closest('[role="menu"]') === menu;
  }

  function textOf(label: HTMLLabelElement, select: HTMLSelectElement): string {
    return [...label.childNodes]
      .filter((node) => node !== select)
      .map((node) => node.textContent)
      .join("")
      .trim();
  }

  function pick(select: HTMLSelectElement, option: HTMLOptionElement): void {
    if (option.selected) return;
    option.selected = true;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function picker(select: HTMLSelectElement): void {
    const label = select.closest("label");
    const group = document.createElement("div");
    group.className = "sn-menu-picker";
    group.setAttribute("role", "group");
    const name =
      select.getAttribute("aria-label") ??
      (label == null ? "" : textOf(label, select));
    if (name !== "") group.setAttribute("aria-label", name);
    for (const option of select.options) {
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "menuitemradio");
      item.setAttribute("aria-checked", String(option.selected));
      item.disabled = option.disabled;
      item.textContent = option.label;
      item.addEventListener("click", () => {
        pick(select, option);
      });
      group.append(item);
    }
    select.dataset.snMenuPicker = "";
    (label ?? select).after(group);
  }

  function prepare(): void {
    if (menu == null) return;
    for (const group of menu.querySelectorAll(".sn-menu-picker"))
      if (owned(group)) group.remove();
    for (const select of menu.querySelectorAll("select"))
      if (owned(select) && !select.multiple) picker(select);
    for (const element of menu.querySelectorAll("button, a[href]")) {
      if (!owned(element)) continue;
      if (!element.hasAttribute("role"))
        element.setAttribute("role", "menuitem");
      element.setAttribute("tabindex", "-1");
    }
    for (const element of menu.querySelectorAll("li"))
      if (owned(element)) element.setAttribute("role", "none");
    for (const element of menu.querySelectorAll("hr"))
      if (owned(element)) element.setAttribute("role", "separator");
  }

  function items(): Array<HTMLElement> {
    if (menu == null) return [];
    return [...menu.querySelectorAll<HTMLElement>(itemSelector)].filter(
      (element) =>
        owned(element) && !element.matches(":disabled, [aria-disabled='true']"),
    );
  }

  function focusItem(index: number): void {
    const list = items();
    if (list.length === 0) return;
    list[(index + list.length) % list.length]?.focus();
  }

  function arrow(side: "start" | "end"): string {
    const isRTL =
      trigger != null && getComputedStyle(trigger).direction === "rtl";
    return (side === "end") === isRTL ? "ArrowLeft" : "ArrowRight";
  }

  function place(): void {
    if (trigger == null || menu == null) return;
    if (CSS.supports("position-area: block-end")) return;
    const box = trigger.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const isRTL = getComputedStyle(trigger).direction === "rtl";
    const room = innerHeight - box.bottom;
    const top =
      room < height + 8 && box.top > room
        ? Math.max(8, box.top - height - 4)
        : box.bottom + 4;
    const start = isRTL ? box.right - width : box.left;
    const left = Math.min(Math.max(8, start), innerWidth - width - 8);
    menu.style.inset = "auto";
    menu.style.margin = "0";
    menu.style.top = `${String(top)}px`;
    menu.style.left = `${String(left)}px`;
  }

  function open(focus: "first" | "last"): void {
    entry = focus;
    if (menu?.matches(":popover-open") === true)
      focusItem(focus === "first" ? 0 : -1);
    else menu?.showPopover();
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
    focusItem(entry === "first" ? 0 : -1);
    entry = "first";
  }

  function typeahead(event: KeyboardEvent, list: Array<HTMLElement>): boolean {
    if (event.key.length !== 1 || event.altKey || event.ctrlKey) return false;
    if (event.metaKey || event.key === " ") return false;
    const key = event.key.toLocaleLowerCase();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const order = [...list.slice(index + 1), ...list.slice(0, index + 1)];
    const match = order.find((item) =>
      (item.textContent ?? "").trim().toLocaleLowerCase().startsWith(key),
    );
    match?.focus();
    return true;
  }

  function onMenuKey(event: KeyboardEvent): void {
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const key =
      isSubmenu && event.key === arrow("start") ? "Escape" : event.key;
    switch (key) {
      case "ArrowDown": {
        focusItem(index + 1);
        break;
      }
      case "ArrowUp": {
        focusItem(index === -1 ? -1 : index - 1);
        break;
      }
      case "Home": {
        focusItem(0);
        break;
      }
      case "End": {
        focusItem(-1);
        break;
      }
      case "Escape": {
        close();
        break;
      }
      case "Tab": {
        menu?.hidePopover();
        return;
      }
      default: {
        if (!typeahead(event, list)) return;
      }
    }
    event.preventDefault();
    event.stopPropagation();
  }

  function onMenuClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    const item = event.target.closest(itemSelector);
    if (item == null || menu?.contains(item) !== true) return;
    if (item.getAttribute("aria-haspopup") === "menu") return;
    close();
  }

  function onTriggerKey(event: KeyboardEvent): void {
    if (isSubmenu) {
      if (event.key !== arrow("end")) return;
      event.preventDefault();
      event.stopPropagation();
      open("first");
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    open(event.key === "ArrowDown" ? "first" : "last");
  }
</script>

<div
  bind:this={element}
  {...modifiers.forwarded(rest)}
  class={["sn-menu", className]}
  {style}
  {...modifiers.disabled(disabled)}
  data-variant={variant}
  data-testid={testid}
>
  <button
    bind:this={trigger}
    type="button"
    class="sn-menu-trigger"
    id="{id}-trigger"
    style:anchor-name={anchor}
    aria-haspopup="menu"
    aria-expanded={isOpen}
    aria-controls="{id}-menu"
    popovertarget={onprimaryaction == null ? `${id}-menu` : undefined}
    onclick={onprimaryaction == null
      ? undefined
      : () => emit(element, onprimaryaction, "primaryaction", null)}
    oncontextmenu={onprimaryaction == null
      ? undefined
      : (event) => {
          event.preventDefault();
          open("first");
        }}
    onkeydown={onTriggerKey}
  >
    {#if label != null}
      {@render label()}
    {:else}
      {#if icon != null}<SnIcon name={icon} />{/if}
      {#if title != null}<span
          class={{
            "sn-visually-hidden":
              icon != null && variant === "automatic" && !isSubmenu,
          }}>{title}</span
        >{/if}
    {/if}
  </button>
  <div
    bind:this={menu}
    class="sn-menu-popover"
    id="{id}-menu"
    style:position-anchor={anchor}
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

  @supports (position-area: block-end) {
    .sn-menu-popover {
      inset: auto;
      margin: 0.25rem 0;
      position-area: block-end span-inline-end;
      position-try-fallbacks:
        flip-block,
        flip-inline,
        flip-block flip-inline;
    }
  }

  .sn-menu-popover :global(:is(button, a[href])) {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    inline-size: 100%;
    padding: 0.625rem 1rem;
    box-sizing: border-box;
    text-align: start;
    color: var(--sn-label);
  }

  .sn-menu-popover :global(:is(button, a[href]):focus) {
    outline: none;
    background: var(--sn-fill);
  }

  .sn-menu-popover :global([role="menuitemradio"])::before {
    content: "";
    inline-size: 1em;
  }

  .sn-menu-popover
    :global([role="menuitemradio"][aria-checked="true"])::before {
    content: "✓" / "";
  }

  .sn-menu-popover :global(hr) {
    margin: 0.25rem 0;
    border: 0;
    border-block-start: 0.5px solid var(--sn-separator);
  }
</style>
