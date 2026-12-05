<script lang="ts">
  let taps = $state(0);
  let locked = $state(true);
  let darkSheet = $state(false);
  let note = $state("");
  let loading = $state(true);
  let hidden = $state(true);
  let wifi = $state(true);
  let guests = $state(2);
</script>

<div class="overflow-y-auto" ios:scroll-dismisses-keyboard="interactively">
  <div class="flex flex-col items-center gap-4 w-full p-4">
    <label class="w-full">
      <p>Japanese dates</p>
      <input type="date" value="2026-03-14" lang="ja-JP" />
    </label>
    <div class="flex items-center gap-2 w-fit" dir="rtl">
      <p>1</p>
      <p>2</p>
      <p>3</p>
    </div>
    <p testid="pinned-size" ios:dynamic-type-size="xxxLarge">
      Extra large text
    </p>
    <p testid="capped-size" ios:dynamic-type-size={{ max: "large" }}>
      Never larger than Large
    </p>
    <div
      class="flex flex-col items-center gap-0.5 w-fit p-4"
      colorscheme="dark"
      background="systemBackground"
      radius={12}
    >
      <p>Always dark</p>
    </div>
    <label class="w-full"
      ><input
        type="checkbox"
        checked={locked}
        onchange={(event) => (locked = event.currentTarget.checked)}
      />Lock</label
    >
    <div class="flex flex-col items-center gap-0.5 w-fit" disabled={locked}>
      <button
        variant="bordered"
        ios:sensory-feedback="success"
        ios:feedback-trigger={taps}
        onclick={() => taps++}
      >
        Tap for a haptic ({taps})
      </button>
    </div>
    <input
      class="w-full"
      testid="note-field"
      placeholder="Scroll to hide the keyboard"
      value={note}
      oninput={(event) => (note = event.currentTarget.value)}
    />
    <button onclick={() => (darkSheet = true)}>Show a dark sheet</button>
    <div
      class="flex flex-col items-center gap-2.5 self-stretch"
      ios:labels-hidden
    >
      <div class="flex items-center gap-2 self-stretch">
        <p>Wi-Fi</p>
        <div class="flex-1"></div>
        <label
          ><input
            type="checkbox"
            checked={wifi}
            onchange={(event) => (wifi = event.currentTarget.checked)}
          />Wi-Fi</label
        >
      </div>
      <div class="flex items-center gap-2 self-stretch">
        <p>Guests</p>
        <p color="secondary" monospaceddigit>{guests}</p>
        <input
          class="flex-1"
          type="number"
          aria-label="Guests"
          value={guests}
          min={1}
          max={10}
          onchange={(event) =>
            (guests = event.currentTarget.valueAsNumber || 1)}
        />
      </div>
    </div>
    <label class="w-full"
      ><input
        type="checkbox"
        checked={loading}
        onchange={(event) => (loading = event.currentTarget.checked)}
      />Show placeholders</label
    >
    <div
      class="flex flex-col items-start gap-1.5 w-fit"
      ios:redacted={loading ? "placeholder" : false}
      testid="order"
    >
      <p font="headline">Order #1042</p>
      <p color="secondary">Three items, arriving Tuesday</p>
      <p ios:unredacted font="caption" color="secondary">Updated just now</p>
    </div>
    <label class="w-full"
      ><input
        type="checkbox"
        checked={hidden}
        onchange={(event) => (hidden = event.currentTarget.checked)}
      />Hide private details</label
    >
    <div
      class="flex flex-col items-center gap-1.5 self-stretch"
      ios:redacted={hidden ? "privacy" : false}
    >
      <label class="w-full">
        Name on card
        <output><p>Alex Morgan</p></output>
      </label>
      <label class="w-full">
        Card number
        <output><p ios:privacy-sensitive>•••• 4242</p></output>
      </label>
    </div>
  </div>
</div>
<dialog bind:open={darkSheet} detents={["medium"]}>
  <p ios:preferred-color-scheme="dark">This sheet asks for dark mode.</p>
</dialog>
