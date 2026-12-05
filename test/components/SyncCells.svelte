<script lang="ts">
  import { untrack } from "svelte";

  const { ahead }: { ahead: number } = $props();
  const rows = $state(
    Array.from({ length: untrack(() => ahead) }, (_, index) => index),
  );
  let box: { getBoundingClientRect: () => { width: number } } | undefined;
  let width = $state(-1);

  Object.assign(globalThis, {
    __svelteRequest: (type: string, _id: number, payload: string) => {
      if (type !== "cell") return null;
      const { index } = JSON.parse(payload) as { index: number };
      rows.push(index);
      return JSON.stringify({ index });
    },
    __svelteCell: (index: number) => {
      rows.push(index);
    },
  });
</script>

<sn-list testid="list">
  {#each rows as index (index)}
    <div class="flex items-center gap-2 w-fit">
      <p>Row {index}</p>
      <p>Detail {index * 2}</p>
    </div>
  {/each}
</sn-list>
<div
  testid="box"
  {@attach (node: typeof box) => {
    box = node;
  }}
  onpointerdown={() => (width = box?.getBoundingClientRect().width ?? -1)}
></div>
<p testid="width">{width}</p>
