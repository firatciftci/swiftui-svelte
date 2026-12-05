<script lang="ts">
  import type { Component } from "svelte";
  import { untrack } from "svelte";
  import { libraries, modifierGroups, sections } from "./catalog/sections";
  import { m } from "./paraglide/messages.js";

  type Entry = { key: string; title: string; component: Component };

  const elements = import.meta.glob<Component>("./catalog/elements/*.svelte", {
    eager: true,
    import: "default",
  });
  const librarySources = import.meta.glob<Component>(
    "./catalog/libraries/*.svelte",
    { eager: true, import: "default" },
  );
  const modifiers = import.meta.glob<Component>(
    "./catalog/modifiers/*.svelte",
    { eager: true, import: "default" },
  );

  const scrollsItself = new Set([
    "a",
    "iframe",
    "img",
    "time",
    "details",
    "fieldset",
    "form",
    "input-checkbox",
    "input-color",
    "input-date",
    "input-file",
    "input-number",
    "input-text",
    "label",
    "select",
    "ios:arrangement",
    "charts",
    "color-and-style",
    "d3",
    "drag-and-drop",
    "sn-drag-image",
    "sn-edit-button",
    "environment",
    "exmarkdown",
    "focus",
    "frame-and-layout",
    "gesture-composition",
    "gestures",
    "icons",
    "keyboard",
    "liquid-glass",
    "sn-list",
    "list-rows",
    "mdsvex",
    "sn-date-picker",
    "present",
    "primary",
    "sn-bar",
    "search-suggestions",
    "secondary",
    "sn-search",
    "sn-section-actions",
    "sn-section",
    "shaders",
    "signals",
    "superforms",
    "sn-swipe-actions",
    "sn-table-column",
    "sn-table-row",
    "sn-table",
    "textarea",
    "transforms",
  ]);

  function entry(key: string, title: string, component?: Component): Entry {
    if (component == null)
      throw new Error(`The catalog has no ${key} example.`);
    return { key, title, component };
  }

  const groups = [
    ...sections.map((section) => ({
      title: section.title,
      fullscreen: section.fullscreen ?? false,
      entries: section.elements.map((name) =>
        entry(
          name,
          name,
          elements[`./catalog/elements/${name.replace(":", "-")}.svelte`],
        ),
      ),
    })),
    {
      title: "Libraries",
      fullscreen: false,
      entries: libraries.map((name) =>
        entry(name, name, librarySources[`./catalog/libraries/${name}.svelte`]),
      ),
    },
    {
      title: m.catalog_modifiers(),
      fullscreen: false,
      entries: modifierGroups.map((group) =>
        entry(
          group.name,
          group.title,
          modifiers[`./catalog/modifiers/${group.name}.svelte`],
        ),
      ),
    },
  ];

  const { initial }: { initial?: string } = $props();
  const initialKey = untrack(() => initial);
  const initialGroup = groups.find((group) =>
    group.entries.some((item) => item.key === initialKey),
  );
  const initialEntry = initialGroup?.entries.find(
    (item) => item.key === initialKey,
  );
  if (initialKey != null && initialEntry == null)
    throw new Error(`The catalog has no ${initialKey} page.`);

  let stack: Array<Entry> = $state.raw(
    initialEntry == null || initialGroup?.fullscreen === true
      ? []
      : [initialEntry],
  );
  let cover: Entry | null = $state.raw(
    initialGroup?.fullscreen === true ? (initialEntry ?? null) : null,
  );
</script>

<sn-stack onpop={({ detail: depth }) => (stack = stack.slice(0, depth))}>
  <sn-screen title={m.tab_catalog()}>
    <sn-list>
      {#each groups as group (group.title)}
        <sn-section header={group.title}>
          {#each group.entries as item (item.key)}
            <button
              testid="catalog-{item.key}"
              onclick={() => {
                if (group.fullscreen) cover = item;
                else stack = [...stack, item];
              }}
            >
              <div class="flex items-center gap-2 w-full">
                <p
                  color="primary"
                  design={item.key === item.title ? "monospaced" : "default"}
                >
                  {item.title}
                </p>
                <div class="flex-1"></div>
                <sn-icon
                  name={group.fullscreen
                    ? "sf:arrow.up.left.and.arrow.down.right"
                    : "sf:chevron.right"}
                  font="footnote"
                  weight="semibold"
                  color="tertiaryLabel"
                />
              </div>
            </button>
          {/each}
        </sn-section>
      {/each}
    </sn-list>
  </sn-screen>
  {#each stack as item, index (index)}
    <sn-screen
      title={item.title}
      titledisplaymode="inline"
      tabbarvisibility="hidden"
    >
      {#if scrollsItself.has(item.key)}
        <item.component />
      {:else}
        <div class="overflow-y-auto">
          <item.component />
        </div>
      {/if}
    </sn-screen>
  {/each}
</sn-stack>

{#if cover != null}
  <dialog open presentation="full-screen" onclose={() => (cover = null)}>
    <div class="flex flex-col items-center gap-0 size-full">
      <div class="grid flex-1 self-stretch">
        <cover.component />
      </div>
      <button
        testid="catalog-close"
        variant="prominent"
        padding
        onclick={() => (cover = null)}
      >
        {m.catalog_close()}
      </button>
    </div>
  </dialog>
{/if}
