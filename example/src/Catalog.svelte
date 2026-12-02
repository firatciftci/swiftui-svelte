<script lang="ts">
  import type { Component } from "svelte";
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
    "anylayout",
    "ios:arrangement",
    "asyncimage",
    "charts",
    "color-and-style",
    "colorpicker",
    "d3",
    "datepicker",
    "datetext",
    "disclosuregroup",
    "drag-and-drop",
    "dragpreview",
    "sn-edit-button",
    "environment",
    "exmarkdown",
    "focus",
    "formview",
    "frame-and-layout",
    "gesture-composition",
    "gestures",
    "icons",
    "keyboard",
    "labeledcontent",
    "lazyhgrid",
    "lazyhstack",
    "lazyvgrid",
    "lazyvstack",
    "liquid-glass",
    "sn-list",
    "list-rows",
    "mdsvex",
    "sn-date-picker",
    "picker",
    "present",
    "safeareabar",
    "safeareainset",
    "scrollview",
    "search-suggestions",
    "sn-search",
    "sn-section-actions",
    "sn-section",
    "securefield",
    "shaders",
    "slider",
    "stepper",
    "superforms",
    "sn-swipe-actions",
    "sn-table-column",
    "sn-table-row",
    "sn-table",
    "textarea",
    "textfield",
    "toggle",
    "transforms",
    "webpage",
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
  const initialGroup = groups.find((group) =>
    group.entries.some((item) => item.key === initial),
  );
  const initialEntry = initialGroup?.entries.find(
    (item) => item.key === initial,
  );

  let stack: Array<Entry> = $state.raw(
    initialEntry == null || initialGroup?.fullscreen === true
      ? []
      : [initialEntry],
  );
  let cover: Entry | null = $state.raw(
    initialGroup?.fullscreen === true ? (initialEntry ?? null) : null,
  );
</script>

<sn-stack onpop={(depth) => (stack = stack.slice(0, depth))}>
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
              <hstack>
                <txt
                  color="primary"
                  design={item.key === item.title ? "monospaced" : "default"}
                >
                  {item.title}
                </txt>
                <spacer />
                <sn-icon
                  name={group.fullscreen
                    ? "sf:arrow.up.left.and.arrow.down.right"
                    : "sf:chevron.right"}
                  font="footnote"
                  weight="semibold"
                  color="tertiaryLabel"
                />
              </hstack>
            </button>
          {/each}
        </sn-section>
      {/each}
    </sn-list>
  </sn-screen>
  {#each stack as item, index (index)}
    <sn-screen title={item.title} titledisplaymode="inline">
      {#if scrollsItself.has(item.key)}
        <item.component />
      {:else}
        <scrollview>
          <item.component />
        </scrollview>
      {/if}
    </sn-screen>
  {/each}
</sn-stack>

{#if cover != null}
  <fullscreencover onpresentedchange={() => (cover = null)}>
    <vstack spacing={0}>
      <cover.component />
      <button
        testid="catalog-close"
        variant="prominent"
        padding
        onclick={() => (cover = null)}
      >
        {m.catalog_close()}
      </button>
    </vstack>
  </fullscreencover>
{/if}
