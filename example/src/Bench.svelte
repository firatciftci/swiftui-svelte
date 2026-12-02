<script lang="ts">
  import { flushSync, onMount } from "svelte";
  import { stats } from "@sveltenative/swiftui";
  import { nativeModule } from "@sveltenative/swiftui/native";

  const ROWS = 1000;
  const diagnostics = nativeModule("diagnostics");
  const instructions = async () => Number(await diagnostics.instructions());
  const allocations = async () => Number(await diagnostics.allocations());
  const nextFrame = async () => Number(await diagnostics.frame());
  const millions = (value: number) => (value / 1_000_000).toFixed(1);

  let rows = $state<Array<{ id: number; label: string; done: boolean }>>([]);
  let page = $state(false);
  let entries = $state<Array<{ id: number; title: string; body: string }>>([]);
  let text = $state("");
  let status = $state("Starting");
  let field: { id: number } | undefined;
  let nextId = 1;
  let pass = "cold";

  const wait = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms));
  const ms = (value: number) => `${value.toFixed(1)}ms`;

  function makeRows(count: number) {
    const created: typeof rows = [];
    for (let index = 0; index < count; index++) {
      const id = nextId++;
      created.push({ id, label: `Row ${id}`, done: id % 3 === 0 });
    }
    return created;
  }

  async function measure(name: string, change: () => void) {
    status = name;
    await wait(400);
    __nativeStats();
    __nativeWatchFrames(2000);
    const before = { ...stats };
    await diagnostics.mark(`${name} start`);
    const allocated = await allocations();
    const counted = await instructions();
    const start = __nativeNow();
    flushSync(change);
    const svelte = __nativeNow() - start;
    const framed = await nextFrame();
    await wait(600);
    const minstr = ((await instructions()) - counted) / 1_000_000;
    const allocs = (await allocations()) - allocated;
    await diagnostics.mark(`${name} end`);
    const native = __nativeStats();
    console.log(
      [
        `BENCH ${name.padEnd(12)}`,
        `pass=${pass}`,
        `svelte=${ms(svelte)}`,
        `serialize=${ms(stats.serializeMs - before.serializeMs)}`,
        `swift=${ms(native.applyMs)}`,
        `ops=${stats.ops - before.ops}`,
        `kb=${((stats.bytes - before.bytes) / 1024).toFixed(0)}`,
        `minstr=${minstr.toFixed(1)}`,
        `frame=${millions(framed - counted)}`,
        `allocs=${allocs}`,
        `maxFrame=${ms(native.maxFrameGapMs)}`,
      ].join(" "),
    );
  }

  async function scroll(name: string) {
    status = name;
    await wait(400);
    await diagnostics.mark(`${name} start`);
    const report = String(await diagnostics.scroll(10_000, 2));
    await diagnostics.mark(`${name} end`);
    const result = JSON.parse(report) as Record<string, number>;
    console.log(
      [
        `BENCH ${name.padEnd(12)}`,
        `pass=${pass}`,
        ...Object.entries(result).map(([key, value]) => `${key}=${value}`),
      ].join(" "),
    );
  }

  async function typing() {
    status = "typing";
    await wait(400);
    __nativeStats();
    __nativeWatchFrames(2000);
    const latencies: Array<number> = [];
    for (const character of "Svelte Native") {
      const start = __nativeNow();
      if (field != null) __svelteDispatch(field.id, "input", text + character);
      await wait(0);
      latencies.push(stats.lastCommitEnd - start);
      await wait(50);
    }
    latencies.sort((a, b) => a - b);
    const native = __nativeStats();
    console.log(
      [
        `BENCH ${"typing".padEnd(12)}`,
        `median=${ms(latencies[Math.floor(latencies.length / 2)] ?? 0)}`,
        `max=${ms(latencies.at(-1) ?? 0)}`,
        `maxFrame=${ms(native.maxFrameGapMs)}`,
      ].join(" "),
    );
  }

  async function churn() {
    status = "churn";
    for (let round = 0; round < 5; round++) {
      flushSync(() => (rows = makeRows(ROWS)));
      await wait(150);
      flushSync(() => (rows = []));
      await wait(150);
    }
    for (let round = 0; round < 6; round++) {
      __nativeGC();
      const garbage: Array<Array<number>> = [];
      for (let index = 0; index < 200; index++)
        garbage.push(new Array(10_000).fill(index));
      await wait(500);
    }
    console.log(
      `BENCH ${"churn".padEnd(12)} created=${nextId - 1} rows, live-js=${stats.live} native-nodes=${__nativeStats().nodes}`,
    );
  }

  function cpu() {
    const start = __nativeNow();
    let value = 0;
    for (let index = 0; index < 5_000_000; index++) {
      value = (value + index * 7) % 1_000_003;
    }
    console.log(
      `BENCH ${"cpu-loop".padEnd(12)} ${ms(__nativeNow() - start)} (${value})`,
    );
  }

  onMount(() => {
    void (async () => {
      console.log(
        `BENCH ${"launch".padEnd(12)} frame=${millions(await nextFrame())}`,
      );
      await wait(1000);
      cpu();
      for (pass of ["cold", "warm"]) {
        await measure("create", () => (rows = makeRows(ROWS)));
        await scroll("scroll");
        await measure("update-all", () => {
          for (const row of rows) row.label += "!";
        });
        await measure("update-one", () => {
          const row = rows[Math.floor(rows.length / 2)];
          if (row != null) row.label = "Changed";
        });
        await measure("toggle-all", () => {
          for (const row of rows) row.done = !row.done;
        });
        await measure("reverse", () => rows.reverse());
        await measure("append-one", () => rows.push(...makeRows(1)));
        if (pass === "warm") await typing();
        await measure("clear", () => (rows = []));
      }
      await measure("idle", () => {});
      await churn();
      flushSync(() => (page = true));
      await wait(500);
      for (pass of ["cold", "warm"]) {
        await measure("page-create", () => {
          entries = Array.from({ length: 300 }, (_, index) => ({
            id: index,
            title: `Entry ${index}`,
            body: `The meaning of entry ${index}, with a few more words to wrap.`,
          }));
        });
        await scroll("page-scroll");
        await measure("page-update", () => {
          for (const entry of entries) entry.title += "!";
        });
        await measure("page-update-one", () => {
          const entry = entries[150];
          if (entry != null) entry.title = "Changed";
        });
        await measure("page-clear", () => (entries = []));
      }
      status = "Done";
      console.log("BENCH done");
    })();
  });
</script>

<navstack>
  <screen title="Benchmark">
    {#if page}
      <scrollview>
        <vstack alignment="leading" spacing={12} padding>
          <txt font="headline">{status}</txt>
          {#each entries as entry (entry.id)}
            <vstack alignment="leading" spacing={4}>
              <txt font="headline">{entry.title}</txt>
              <txt color="secondary">{entry.body}</txt>
              <hstack spacing={6}>
                <sfsymbol name="book" />
                <txt font="caption">Source {entry.id}</txt>
              </hstack>
            </vstack>
          {/each}
        </vstack>
      </scrollview>
    {:else}
      <list>
        <txt font="headline">{status}</txt>
        <textfield
          value={text}
          oninput={(value) => (text = value)}
          {@attach (node: { id: number }) => {
            field = node;
          }}
        />
        {#each rows as row (row.id)}
          <hstack>
            <txt>{row.label}</txt>
            <spacer />
            <toggle
              checked={row.done}
              onchange={(checked) => (row.done = checked)}
            />
          </hstack>
        {/each}
      </list>
    {/if}
  </screen>
</navstack>
