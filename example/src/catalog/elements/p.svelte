<script lang="ts">
  import type { EventElement } from "@sveltenative/core/elements";
  import { withAnimation } from "@sveltenative/core";

  const units = ["character", "word", "line"] as const;
  const saved = "";

  let tapped = $state("Nothing tapped yet");
  let pointing = $state(false);
  let revealed = $state(0);
  let unit = $state<(typeof units)[number]>("character");

  function toggleReveal() {
    const target = revealed === 1 ? 0 : 1;
    withAnimation(() => (revealed = target), {
      type: "linear",
      duration: 3000,
    });
  }

  function measure(label: string, span: EventElement) {
    const rect = span.getBoundingClientRect();
    const count = span.getClientRects().length;
    const lines = count === 1 ? "1 line" : `${count} lines`;
    tapped = `Tapped “${label}” at ${rect.x}, ${rect.y} on ${lines}`;
  }
</script>

<div class="flex flex-col items-start gap-3 w-full p-4">
  <h1>Large title</h1>
  <h2>Second title</h2>
  <h3>Third title</h3>
  <h4>Fourth title</h4>
  <p>
    A paragraph with <strong>bold</strong>, <em>italic</em>, <code>code</code>,
    <span class="text-red-700 dark:text-red-400">a span</span>, and
    <small>small print</small>.
  </p>
  <p testid="truncated-paragraph" lines={2} truncation="tail">
    A paragraph that stops after two lines, with its tail cut off when it
    doesn't fit.
  </p>
  <p alignment="center" balanced>
    A centered paragraph whose lines come out an even width.
  </p>
  <p selectable>Select and copy this paragraph.</p>
  <p markdown>Renders **bold** and *italic* as Markdown.</p>
  <p>{saved === "" ? "Nothing saved yet" : `Saved: ${saved}`}</p>
  <p testid="span-text">
    <span
      underline
      underlinestyle="dotted"
      color="accent"
      onclick={(event) => measure("This word", event.currentTarget)}
      >This word</span
    >
    and
    <span
      underline
      underlinestyle="dotted"
      color="accent"
      onclick={(event) => measure("this longer phrase", event.currentTarget)}
      >this longer phrase, which wraps onto the next line,</span
    >
    report where they are when you tap them, and
    <span
      background={pointing ? "yellow" : "clear"}
      onpointerenter={() => (pointing = true)}
      onpointerleave={() => (pointing = false)}>this one</span
    >
    lights up under a trackpad pointer.
  </p>
  <p testid="span-result" font="caption" color="secondary">{tapped}</p>
  <p
    testid="reveal-text"
    font="title3"
    textreveal={{ progress: revealed, unit }}
  >
    Each piece of this sentence fades in as the reveal reaches it.
  </p>
  <div class="flex items-center gap-2 self-stretch">
    <select
      value={unit}
      class="flex-1"
      variant="segmented"
      onchange={(event) =>
        (unit =
          units.find((name) => name === event.currentTarget.value) ?? unit)}
    >
      <option value="character">Characters</option>
      <option value="word">Words</option>
      <option value="line">Lines</option>
    </select>
    <button testid="reveal-button" variant="bordered" onclick={toggleReveal}
      >{revealed === 1 ? "Hide" : "Reveal"}</button
    >
  </div>
</div>
