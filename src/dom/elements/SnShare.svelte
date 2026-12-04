<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";
  import { copiedText, isEmpty, shareData, sharedItems } from "../share.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  const {
    item,
    subject,
    message,
    title,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: Omit<NativeElements["sn-share"], "item"> & {
    item?: unknown;
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let canShare = $state(true);
  let canCopy = $state(true);
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const shared = $derived(sharedItems(item));
  const copyable = $derived(copiedText(shared));
  const fallback = $derived(
    shared.links.length > 0 ? strings.copyLink : strings.copy,
  );
  const isUnavailable = $derived(
    canShare
      ? isEmpty(shareData(shared, subject, message, true))
      : copyable == null || !canCopy,
  );

  $effect(() => {
    canShare = typeof navigator.share === "function";
    canCopy = "clipboard" in navigator;
    return () => {
      clearTimeout(timer);
    };
  });

  function copy(): void {
    if (copyable == null) return;
    let writing: Promise<void>;
    try {
      writing = navigator.clipboard.writeText(copyable);
    } catch {
      return;
    }
    void writing.then(
      () => {
        copied = true;
        clearTimeout(timer);
        timer = setTimeout(() => {
          copied = false;
        }, 2000);
      },
      () => {},
    );
  }

  function isSendable(data: ShareData): boolean {
    return typeof navigator.canShare === "function"
      ? navigator.canShare(data)
      : data.files == null;
  }

  function share(): void {
    if (!canShare) {
      copy();
      return;
    }
    const data = shareData(shared, subject, message, true);
    const sendable =
      data.files == null || isSendable(data)
        ? data
        : shareData(shared, subject, message, false);
    if (isEmpty(sendable) || !isSendable(sendable)) {
      copy();
      return;
    }
    void navigator.share(sendable).catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        copy();
    });
  }
</script>

<button
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  type="button"
  class={["sn-share", className]}
  {style}
  {...modifiers.disabled(isUnavailable || disabled)}
  data-testid={testid}
  onclick={share}
>
  {#if copied}
    {strings.copied}
  {:else if title == null && children != null}
    {@render children()}
  {:else}
    <Glyph name="share" />{title ?? (canShare ? strings.share : fallback)}
  {/if}
</button>
<span class="sn-visually-hidden" role="status"
  >{copied ? strings.copied : ""}</span
>

<style>
  .sn-share {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    color: var(--sn-tint);
  }

  .sn-share:disabled {
    opacity: 0.4;
  }
</style>
