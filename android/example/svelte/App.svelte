<script lang="ts">
  import Bench from "./Bench.svelte";

  let selected = $state(0);
  let taps = $state(0);
  let name = $state("Svelte Native");
  let darkPreview = $state(false);
  let volume = $state(40);
  let sheetOpen = $state(false);
  const languages = ["Svelte", "Turkish", "Kurdish", "Greek"];
</script>

<sn-tabs {selected} onchange={(index: number) => (selected = index)}>
  <sn-tab label="Home" icon="material-symbols:home">
    <sn-stack>
      <sn-screen title="Home">
        <div class="flex flex-col gap-4 p-4">
          <h1 class="text-3xl font-bold">Hello, {name}</h1>
          <p>
            This screen is a Svelte component. You tapped <strong>{taps}</strong
            > times.
          </p>
          <button
            class="rounded-lg bg-brand-600 p-3 text-white"
            onclick={() => taps++}>Tap me</button
          >
          <div class="flex flex-row items-center gap-2">
            <sn-icon name="material-symbols:favorite" aria-label="Favorite" />
            <sn-icon name="lucide:heart" aria-label="Heart from Lucide" />
            <span>Two icon sets, one screen</span>
          </div>
        </div>
      </sn-screen>
    </sn-stack>
  </sn-tab>

  <sn-tab label="Controls" icon="material-symbols:tune">
    <sn-stack>
      <sn-screen title="Controls">
        <div class="flex flex-col gap-4 p-4">
          <input
            type="text"
            placeholder="Your name"
            value={name}
            oninput={(value: string) => (name = value)}
          />
          <label class="flex flex-row items-center">
            <span>Dark preview</span>
            <div class="flex-1"></div>
            <input
              type="checkbox"
              switch
              checked={darkPreview}
              onchange={(value: boolean) => (darkPreview = value)}
            />
          </label>
          <label class="flex flex-col gap-2">
            <span>Volume {volume}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={volume}
              oninput={(value: number) => (volume = value)}
            />
          </label>
          <button
            class="rounded-lg border p-3"
            onclick={() => (sheetOpen = true)}>Show sheet</button
          >
          <dialog
            open={sheetOpen}
            onpresentedchange={(value: boolean) => (sheetOpen = value)}
          >
            <div class="flex flex-col gap-3 p-4">
              <h2 class="text-xl font-semibold">Sheet</h2>
              <p>A modal bottom sheet, presented from script.</p>
              <button
                class="rounded-lg bg-brand-600 p-3 text-white"
                onclick={() => (sheetOpen = false)}>Done</button
              >
            </div>
          </dialog>
        </div>
      </sn-screen>
    </sn-stack>
  </sn-tab>

  <sn-tab label="Languages" icon="material-symbols:format-list-bulleted">
    <sn-stack>
      <sn-screen title="Languages">
        <sn-list>
          <sn-section header="Spoken in Anatolia">
            {#each languages as language (language)}
              <div class="flex flex-row items-center p-4">
                <p>{language}</p>
                <div class="flex-1"></div>
                <sn-icon
                  name="material-symbols:favorite"
                  aria-label={`Favorite ${language}`}
                />
              </div>
            {/each}
          </sn-section>
        </sn-list>
      </sn-screen>
    </sn-stack>
  </sn-tab>

  <sn-tab label="Bench" icon="material-symbols:speed">
    <Bench />
  </sn-tab>
</sn-tabs>
