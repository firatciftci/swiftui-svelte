<script lang="ts">
  import { loadLocale } from "wuchale/load-utils";
  import "./locales/main.loader.svelte.js";

  const { locale, name }: { locale: string; name: string } = $props();
</script>

{#await loadLocale(locale) then}
  <txt testid="hello">Hello, {name}!</txt>
  <btn testid="save">Save changes</btn>
{/await}
