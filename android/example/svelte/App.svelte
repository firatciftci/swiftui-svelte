<script lang="ts">
  import Heart from "@lucide/svelte/icons/heart";
  import Bench from "./Bench.svelte";

  let selection = $state<string | number>(0);
  let taps = $state(0);
  let name = $state("Svelte Native");
  let isDarkPreview = $state(false);
  let volume = $state(40);
  let isSheetPresented = $state(false);
  let seconds = $state(0);
  const languages = ["Svelte", "Turkish", "Kurdish", "Greek"];

  $effect(() => {
    if (selection !== 0) return;
    const timer = setInterval(() => seconds++, 1000);
    return () => clearInterval(timer);
  });
</script>

<tabview {selection} onselectionchange={(value) => (selection = value)}>
  <tab title="Home">
    <navstack>
      <screen title="Home">
        <vstack alignment="leading" class="gap-4 p-4">
          <h1>Hello, {name}</h1>
          <p>
            This screen is a Svelte component. You tapped <strong>{taps}</strong
            > times.
          </p>
          <btn variant="prominent" onclick={() => taps++}>Tap me</btn>
          <txt>Open for {seconds} s</txt>
          <hstack class="gap-2">
            <Heart aria-label="Heart" />
            <txt>A Lucide icon, drawn from its SVG</txt>
          </hstack>
        </vstack>
      </screen>
    </navstack>
  </tab>

  <tab title="Controls">
    <navstack>
      <screen title="Controls">
        <vstack alignment="leading" class="gap-4 p-4">
          <textfield
            placeholder="Your name"
            value={name}
            oninput={(value) => (name = value)}
          ></textfield>
          <toggle
            checked={isDarkPreview}
            onchange={(value) => (isDarkPreview = value)}>Dark preview</toggle
          >
          <txt>Volume {volume}</txt>
          <slider
            min={0}
            max={100}
            value={volume}
            oninput={(value) => (volume = value)}
          ></slider>
          <btn variant="bordered" onclick={() => (isSheetPresented = true)}
            >Show sheet</btn
          >
          <sheet
            presented={isSheetPresented}
            onpresentedchange={(value) => (isSheetPresented = value)}
          >
            <vstack alignment="leading" class="gap-3 p-4">
              <h2>Sheet</h2>
              <p>A modal bottom sheet, presented from script.</p>
              <btn
                variant="prominent"
                onclick={() => (isSheetPresented = false)}>Done</btn
              >
            </vstack>
          </sheet>
        </vstack>
      </screen>
    </navstack>
  </tab>

  <tab title="Languages">
    <navstack>
      <screen title="Languages">
        <list>
          <sectionview header="Spoken in Anatolia">
            {#each languages as language (language)}
              <hstack>
                <txt>{language}</txt>
                <spacer></spacer>
                <Heart aria-label={`Favorite ${language}`} />
              </hstack>
            {/each}
          </sectionview>
        </list>
      </screen>
    </navstack>
  </tab>

  <tab title="Bench">
    <Bench />
  </tab>
</tabview>
