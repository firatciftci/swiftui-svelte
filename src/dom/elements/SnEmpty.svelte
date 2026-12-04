<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import modifiers from "../modifiers.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    icon,
    description,
    variant = "automatic",
    query,
    testid,
    class: className,
    style,
    disabled,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-empty"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  const isSearch = $derived(variant === "search");
  const heading = $derived(isSearch ? (title ?? strings.noResults) : title);
  const detail = $derived.by(() => {
    if (!isSearch || description != null) return description;
    return query != null && query !== ""
      ? strings.noResultsFor(query)
      : strings.checkSpelling;
  });
</script>

<div
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class={["sn-empty", className]}
  {style}
  {...modifiers.disabled(disabled)}
  role="status"
  data-testid={testid}
>
  {#if icon != null}
    <span class="sn-empty-icon"><SnIcon name={icon} /></span>
  {:else if isSearch}
    <span class="sn-empty-icon"><Glyph name="search" /></span>
  {/if}
  {#if heading != null}<h2>{heading}</h2>{/if}
  {#if detail != null}<p>{detail}</p>{/if}
  {#if children != null}
    <div class="sn-empty-actions">{@render children()}</div>
  {/if}
</div>

<style>
  .sn-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    padding: 2.5rem 1.5rem;
    text-align: center;
    color: var(--sn-secondary-label);
  }

  .sn-empty-icon {
    display: inline-flex;
    font-size: 3rem;
  }

  h2 {
    margin: 0.5rem 0 0;
    font-size: 1.375rem;
    font-weight: 700;
    color: var(--sn-label);
  }

  p {
    margin: 0;
    font-size: 0.9375rem;
  }

  .sn-empty-actions {
    display: flex;
    gap: 1rem;
    margin-block-start: 0.5rem;
  }
</style>
