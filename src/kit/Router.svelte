<script lang="ts">
  import { untrack } from "svelte";
  import { root } from "virtual:sveltenative/routes";
  import type { AnimationOptions } from "../elements.ts";
  import type { IconName } from "../icons/types.ts";
  import type { Entry } from "./client.svelte.ts";
  import { currentRouter } from "./client.svelte.ts";
  import EntryView from "./EntryView.svelte";
  import RouteStack from "./RouteStack.svelte";
  import { start } from "./start.svelte.ts";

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
      icon?: IconName;
      badge?: string | number;
      role?: "search";
    }>;
    transition?: "push" | "fade";
    animation?: AnimationOptions;
    restore?: boolean;
    progress?: boolean;
  } = $props();

  const router = currentRouter();

  $effect.pre(() => {
    router.animation = transition === "fade" ? animation : true;
  });

  start(
    router,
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
    <sn-toolbar placement="trailing"><progress></progress></sn-toolbar>
  {/if}
{/snippet}

{#snippet presented(entry: Entry)}
  <sn-stack>
    <sn-screen
      title={entry.screen.title}
      subtitle={entry.screen.subtitle}
      backbuttonhidden={entry.screen.backButtonHidden}
    >
      <EntryView {entry} />
      {@render spinner()}
    </sn-screen>
  </sn-stack>
{/snippet}

{#snippet presentations()}
  {#if modal?.route?.page.presentation === "fullScreen"}
    <dialog open presentation="full-screen" onclose={() => router.dismiss()}>
      {@render presented(modal)}
    </dialog>
  {:else if modal != null}
    <dialog open onclose={() => router.dismiss()}>
      {@render presented(modal)}
    </dialog>
  {/if}
{/snippet}

{#snippet pushed(stack: Array<Entry>, tab: number)}
  <RouteStack {stack}>
    <sn-stack onpop={({ detail: depth }) => router.pop(depth, tab)}>
      {#each stack as entry (entry.key)}
        <sn-screen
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
        </sn-screen>
      {/each}
    </sn-stack>
  </RouteStack>
{/snippet}

{#snippet faded(stack: Array<Entry>, tab: number)}
  <div style="position:relative;width:100%;height:100%" namespace>
    {#each stack.slice(-1) as top (top.key)}
      <div
        style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center"
        transition="opacity"
        {animation}
      >
        <EntryView entry={top} />
      </div>
    {/each}
    {#if tab === router.tab}
      {#if isSlow && modal == null}
        <div
          style="position:absolute;top:0;left:0;right:0;display:flex;justify-content:center"
        >
          <progress padding></progress>
        </div>
      {/if}
      {@render presentations()}
    {/if}
  </div>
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
    <sn-tabs
      selection={router.tab}
      onselectionchange={({ detail }) => router.select(Number(detail))}
    >
      {#each tabs as tab, index (tab.href)}
        <sn-tab
          title={tab.title}
          icon={tab.icon}
          badge={tab.badge}
          role={tab.role}
          value={index}
        >
          {@render screens(router.stacks[index] ?? [], index)}
        </sn-tab>
      {/each}
    </sn-tabs>
  {:else}
    {@render screens(router.stack, 0)}
  {/if}
{/snippet}

{#if RootLayout != null && router.rootState !== "failed"}
  <RootLayout data={router.rootData} params={{}}>
    {@render content()}
  </RootLayout>
{:else}
  {@render content()}
{/if}
