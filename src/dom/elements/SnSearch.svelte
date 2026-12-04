<script lang="ts">
  import type { Snippet } from "svelte";
  import type { NativeElements } from "../../elements.ts";
  import type { ThisBinding } from "../bind-this.svelte.ts";
  import { bindThis } from "../bind-this.svelte.ts";
  import { emit } from "../events.ts";
  import modifiers from "../modifiers.ts";
  import { strings } from "../strings.ts";
  import Glyph from "./Glyph.svelte";

  let {
    value = $bindable(""),
    debounce = 0,
    oninput,
    onsubmit,
    prompt,
    presented = $bindable(false),
    onpresentedchange,
    children,
    sn_this,
    ...rest
  }: NativeElements["sn-search"] & {
    children?: Snippet;
    sn_this?: ThisBinding;
  } = $props();

  let element: HTMLElement | undefined = $state();

  const id = $props.id();
  let text = $derived(value);
  let field: HTMLInputElement | undefined = $state();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const label = $derived(prompt ?? strings.search);

  $effect(() => () => {
    clearTimeout(timer);
  });

  function commit(): void {
    clearTimeout(timer);
    timer = undefined;
    if (value === text) return;
    value = text;
    emit(element, oninput, "input", text);
  }

  function changed(): void {
    clearTimeout(timer);
    if (debounce <= 0) commit();
    else timer = setTimeout(commit, debounce);
  }

  function present(isPresented: boolean): void {
    if (presented === isPresented) return;
    presented = isPresented;
    emit(element, onpresentedchange, "presentedchange", isPresented);
  }

  function cancel(): void {
    text = "";
    commit();
    field?.blur();
    present(false);
  }
</script>

<search
  bind:this={element}
  {@attach bindThis(sn_this)}
  {...modifiers.forwarded(rest)}
  class="sn-search"
>
  <form
    action=""
    onsubmit={(event) => {
      event.preventDefault();
      commit();
      emit(element, onsubmit, "submit", null);
    }}
  >
    <label class="sn-search-field" for="{id}-field">
      <Glyph name="search" />
      <span class="sn-visually-hidden">{label}</span>
      <input
        bind:this={field}
        bind:value={text}
        id="{id}-field"
        type="search"
        name="q"
        placeholder={label}
        enterkeyhint="search"
        autocomplete="off"
        oninput={changed}
        onfocus={() => present(true)}
        onkeydown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          cancel();
        }}
      />
    </label>
    {#if presented}
      <button type="button" class="sn-search-cancel" onclick={cancel}
        >{strings.cancel}</button
      >
    {/if}
  </form>
  {#if presented && children != null}
    <div class="sn-search-results">{@render children()}</div>
  {/if}
</search>

<style>
  .sn-search {
    position: relative;
    z-index: 2;
    order: -1;
    padding: 0 1rem 0.5rem;
  }

  form {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sn-search-field {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 0.375rem;
    padding: 0 0.5rem;
    border-radius: 0.625rem;
    background: var(--sn-fill);
    color: var(--sn-secondary-label);
  }

  input {
    flex: 1;
    min-inline-size: 0;
    padding: 0.4375rem 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--sn-label);
    outline: none;
  }

  .sn-search-field:focus-within {
    outline: 2px solid var(--sn-tint);
    outline-offset: 1px;
  }

  .sn-search-cancel {
    color: var(--sn-tint);
  }

  .sn-search-results {
    position: absolute;
    inset-inline: 1rem;
    inset-block-start: 100%;
    z-index: 2;
    max-block-size: 70dvh;
    overflow-y: auto;
    border-radius: var(--sn-radius);
    background: var(--sn-secondary-grouped);
    box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.15);
  }
</style>
