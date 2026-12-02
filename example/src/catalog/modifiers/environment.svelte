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
    <datepicker value="2026-03-14" components="date" lang="ja-JP">
      <txt>Japanese dates</txt>
    </datepicker>
    <hstack dir="rtl" spacing={8}>
      <txt>1</txt>
      <txt>2</txt>
      <txt>3</txt>
    </hstack>
    <txt dynamictypesize="xxxLarge">Extra large text</txt>
    <txt dynamictypesize={{ max: "large" }}>Never larger than Large</txt>
    <vstack
      colorscheme="dark"
      padding
      background="systemBackground"
      radius={12}
    >
      <txt>Always dark</txt>
    </vstack>
    <toggle checked={locked} onchange={(next) => (locked = next)}>Lock</toggle>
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
    <textfield
      placeholder="Scroll to hide the keyboard"
      value={note}
      oninput={(value) => (note = value)}
    />
    <button onclick={() => (darkSheet = true)}>Show a dark sheet</button>
    <vstack spacing={10} labelshidden>
      <hstack>
        <txt>Wi-Fi</txt>
        <spacer />
        <toggle checked={wifi} onchange={(next) => (wifi = next)}>Wi-Fi</toggle>
      </hstack>
      <hstack>
        <txt>Guests</txt>
        <spacer />
        <txt color="secondary" monospaceddigit>{guests}</txt>
        <stepper
          value={guests}
          min={1}
          max={10}
          onchange={(value) => (guests = value)}>{guests} guests</stepper
        >
      </hstack>
    </vstack>
    <toggle checked={loading} onchange={(next) => (loading = next)}
      >Show placeholders</toggle
    >
    <vstack
      alignment="leading"
      spacing={6}
      redacted={loading ? "placeholder" : false}
      testid="order"
    >
      <txt font="headline">Order #1042</txt>
      <txt color="secondary">Three items, arriving Tuesday</txt>
      <txt unredacted font="caption" color="secondary">Updated just now</txt>
    </vstack>
    <toggle checked={hidden} onchange={(next) => (hidden = next)}
      >Hide private details</toggle
    >
    <vstack spacing={6} redacted={hidden ? "privacy" : false}>
      <labeledcontent title="Name on card">
        <txt>Alex Morgan</txt>
      </labeledcontent>
      <labeledcontent title="Card number">
        <txt privacysensitive>•••• 4242</txt>
      </labeledcontent>
    </vstack>
  </vstack>
</scrollview>
{#if darkSheet}
  <sheet detents={["medium"]} onpresentedchange={() => (darkSheet = false)}>
    <txt preferredcolorscheme="dark">This sheet asks for dark mode.</txt>
  </sheet>
{/if}
