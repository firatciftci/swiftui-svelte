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

<scrollview scrolldismisseskeyboard="interactively">
  <vstack spacing={16} padding>
    <label>
      <p>Japanese dates</p>
      <input type="date" value="2026-03-14" lang="ja-JP" />
    </label>
    <hstack dir="rtl" spacing={8}>
      <p>1</p>
      <p>2</p>
      <p>3</p>
    </hstack>
    <p dynamictypesize="xxxLarge">Extra large text</p>
    <p dynamictypesize={{ max: "large" }}>Never larger than Large</p>
    <vstack
      colorscheme="dark"
      padding
      background="systemBackground"
      radius={12}
    >
      <p>Always dark</p>
    </vstack>
    <label
      ><input
        type="checkbox"
        checked={locked}
        onchange={(event) => (locked = event.currentTarget.checked)}
      />Lock</label
    >
    <vstack disabled={locked}>
      <button
        variant="bordered"
        sensoryfeedback="success"
        feedbacktrigger={taps}
        onclick={() => taps++}
      >
        Tap for a haptic ({taps})
      </button>
    </vstack>
    <input
      placeholder="Scroll to hide the keyboard"
      value={note}
      oninput={(event) => (note = event.currentTarget.value)}
    />
    <button onclick={() => (darkSheet = true)}>Show a dark sheet</button>
    <vstack spacing={10} labelshidden>
      <hstack>
        <p>Wi-Fi</p>
        <spacer />
        <label
          ><input
            type="checkbox"
            checked={wifi}
            onchange={(event) => (wifi = event.currentTarget.checked)}
          />Wi-Fi</label
        >
      </hstack>
      <hstack>
        <p>Guests</p>
        <spacer />
        <p color="secondary" monospaceddigit>{guests}</p>
        <input
          type="number"
          value={guests}
          min={1}
          max={10}
          onchange={(event) =>
            (guests = event.currentTarget.valueAsNumber || 1)}
        />
      </hstack>
    </vstack>
    <label
      ><input
        type="checkbox"
        checked={loading}
        onchange={(event) => (loading = event.currentTarget.checked)}
      />Show placeholders</label
    >
    <vstack
      alignment="leading"
      spacing={6}
      redacted={loading ? "placeholder" : false}
      testid="order"
    >
      <p font="headline">Order #1042</p>
      <p color="secondary">Three items, arriving Tuesday</p>
      <p unredacted font="caption" color="secondary">Updated just now</p>
    </vstack>
    <label
      ><input
        type="checkbox"
        checked={hidden}
        onchange={(event) => (hidden = event.currentTarget.checked)}
      />Hide private details</label
    >
    <vstack spacing={6} redacted={hidden ? "privacy" : false}>
      <label>
        Name on card
        <output><p>Alex Morgan</p></output>
      </label>
      <label>
        Card number
        <output><p privacysensitive>•••• 4242</p></output>
      </label>
    </vstack>
  </vstack>
</scrollview>
{#if darkSheet}
  <sheet detents={["medium"]} onpresentedchange={() => (darkSheet = false)}>
    <p preferredcolorscheme="dark">This sheet asks for dark mode.</p>
  </sheet>
{/if}
