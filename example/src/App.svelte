<script lang="ts">
  import { matchURL, onOpenURL, restorable } from "@sveltenative/swiftui/app";
  import { Router } from "@sveltenative/swiftui/kit";
  import Catalog from "./Catalog.svelte";
  import { language } from "./language.svelte";
  import { m } from "./paraglide/messages.js";
  import Playground from "./Playground.svelte";
  import Settings from "./Settings.svelte";
  import { todos } from "./todos.svelte";

  const { catalog }: { catalog?: string } = $props();

  const tab = restorable("app.tab", "todos");

  $effect.pre(() => {
    if (catalog != null) tab.value = "catalog";
  });
  const remaining = $derived(todos.filter((todo) => !todo.done).length);

  $effect(() =>
    onOpenURL((url) => {
      if (matchURL("todos/*", url) != null) tab.value = "todos";
    }),
  );
</script>

<sn-tabs
  bind:selection={tab.value}
  variant="sidebarAdaptable"
  customizationid="main"
  lang={language.locale}
  dir={language.dir}
>
  <sn-tab
    title={m.tab_todos()}
    icon="sf:checklist"
    value="todos"
    badge={remaining}
  >
    <Router />
  </sn-tab>
  <sn-tab-group title={m.tab_section_examples()}>
    <sn-tab title={m.tab_catalog()} icon="sf:square.grid.2x2" value="catalog">
      <Catalog initial={catalog} />
    </sn-tab>
    <sn-tab title={m.tab_playground()} icon="sf:sparkles" value="playground">
      <Playground />
    </sn-tab>
  </sn-tab-group>
  <sn-tab title={m.tab_settings()} icon="sf:gearshape" value="settings">
    <Settings />
  </sn-tab>
</sn-tabs>
