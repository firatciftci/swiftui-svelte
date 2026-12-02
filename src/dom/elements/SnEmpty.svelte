<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import { strings } from "../strings.ts";
  import SnIcon from "./SnIcon.svelte";

  const {
    title,
    symbol,
    description,
    variant = "automatic",
    query,
    class: className,
    style,
    children,
  }: NativeElements["sn-empty"] & { children?: Snippet } = $props();

  const isSearch = $derived(variant === "search");
  const heading = $derived(isSearch ? (title ?? strings.noResults) : title);
  const detail = $derived.by(() => {
    if (!isSearch) return description;
    if (description != null) return description;
    return query != null && query !== ""
      ? strings.noResultsFor(query)
      : strings.checkSpelling;
  });
</script>

<div class={["sn-empty", className]} {style} role="status">
  {#if symbol != null || isSearch}
    <SnIcon name={symbol ?? "magnifyingglass"} />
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

  .sn-empty > :global(.sn-icon) {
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
