<script lang="ts">
  import { untrack } from "svelte";
  import { root } from "virtual:swiftui-svelte/routes";
  import type { AnimationOptions } from "../elements.ts";
  import type { Entry } from "./client.svelte.ts";
  import { router, start } from "./client.svelte.ts";
  import EntryView from "./EntryView.svelte";

  const {
    hosts = [],
    tabs = [],
    transition = "push",
    animation = true,
    restore = true,
    progress = true,
  }: {
    hosts?: Array<string>;
    tabs?: Array<{
      href: string;
      title: string;
      symbol?: string;
      badge?: string | number;
      role?: "search";
    }>;
    transition?: "push" | "fade";
    animation?: AnimationOptions;
    restore?: boolean;
    progress?: boolean;
  } = $props();

  $effect.pre(() => {
    router.animation = transition === "fade" ? animation : true;
  });

  start(
    () => hosts,
    untrack(() => restore),
    untrack(() => tabs.map((tab) => tab.href)),
  );

  const RootLayout = root.layout;
  const modal = $derived(router.modal);
  let isSlow = $state(false);

  $effect(() => {
    if (!progress || router.navigating == null) {
      isSlow = false;
      return;
    }
    const timer = setTimeout(() => (isSlow = true), 250);
    return () => clearTimeout(timer);
  });
</script>

{#snippet spinner()}
  {#if isSlow}
    <toolbar placement="trailing"><progressview></progressview></toolbar>
  {/if}
{/snippet}

{#snippet presented(entry: Entry)}
  <navstack>
    <screen
      title={entry.screen.title}
      subtitle={entry.screen.subtitle}
      backbuttonhidden={entry.screen.backButtonHidden}
    >
      <EntryView {entry} />
      {@render spinner()}
    </screen>
  </navstack>
{/snippet}

{#snippet presentations()}
  {#if modal?.route?.page.presentation === "fullScreen"}
    <fullscreencover onpresentedchange={() => router.dismiss()}>
      {@render presented(modal)}
    </fullscreencover>
  {:else if modal != null}
    <sheet onpresentedchange={() => router.dismiss()}>
      {@render presented(modal)}
    </sheet>
  {/if}
{/snippet}

{#snippet pushed(stack: Array<Entry>, tab: number)}
  <navstack onpop={(depth) => router.pop(depth, tab)}>
    {#each stack as entry (entry.key)}
      <screen
        title={entry.screen.title}
        subtitle={entry.screen.subtitle}
        backbuttonhidden={entry.screen.backButtonHidden}
      >
        <EntryView {entry} />
        {#if entry === stack.at(-1) && tab === router.tab}
          {#if modal == null}
            {@render spinner()}
          {/if}
          {@render presentations()}
        {/if}
      </screen>
    {/each}
  </navstack>
{/snippet}

{#snippet faded(stack: Array<Entry>, tab: number)}
  <zstack maxwidth="infinity" maxheight="infinity" namespace>
    {#each stack.slice(-1) as top (top.key)}
      <vstack
        transition="opacity"
        {animation}
        maxwidth="infinity"
        maxheight="infinity"
      >
        <EntryView entry={top} />
      </vstack>
    {/each}
    {#if tab === router.tab}
      {#if isSlow && modal == null}
        <progressview padding maxheight="infinity" framealignment="top"
        ></progressview>
      {/if}
      {@render presentations()}
    {/if}
  </zstack>
{/snippet}

{#snippet screens(stack: Array<Entry>, tab: number)}
  {#if transition === "fade"}
    {@render faded(stack, tab)}
  {:else}
    {@render pushed(stack, tab)}
  {/if}
{/snippet}

{#snippet content()}
  {#if tabs.length > 0}
    <tabview
      selection={router.tab}
      onselectionchange={(value) => router.select(Number(value))}
    >
      {#each tabs as tab, index (tab.href)}
        <tab
          title={tab.title}
          symbol={tab.symbol}
          badge={tab.badge}
          role={tab.role}
          value={index}
        >
          {@render screens(router.stacks[index] ?? [], index)}
        </tab>
      {/each}
    </tabview>
  {:else}
    {@render screens(router.stack, 0)}
  {/if}
{/snippet}

{#if RootLayout != null}
  <RootLayout data={router.rootData} params={{}}>
    {@render content()}
  </RootLayout>
{:else}
  {@render content()}
{/if}
