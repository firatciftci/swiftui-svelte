<script lang="ts">
  import type { TapValue } from "swiftui-svelte";

  let tapped = $state("Nothing tapped yet");
  let pointing = $state(false);

  function measure(label: string, tap: TapValue) {
    const count = tap.rects?.length ?? 0;
    const lines = count === 1 ? "1 line" : `${count} lines`;
    tapped = `Tapped “${label}” at ${tap.rect?.x ?? 0}, ${tap.rect?.y ?? 0} on ${lines}`;
  }
</script>

<vstack alignment="leading" spacing={12} padding>
  <txt font="title" weight="bold">Rich text</txt>
  <txt color="secondary">
    Spans can be <txt weight="bold" color="primary">bold</txt>,
    <txt italic>italic</txt>, or
    <txt href="https://svelte.dev" underline>links</txt>.
  </txt>
  <txt markdown="Markdown works **too**, with `code` and _emphasis_."></txt>
  <txt lines={1} truncation="middle">
    A long line of text that gets cut off in the middle when it doesn't fit
  </txt>
  <txt selectable font="footnote" tracking={2}>SELECT AND COPY ME</txt>
  <txt font="body"
    >Footnote<txt baselineoffset={6} font="caption">1</txt> and
    <txt underline underlinestyle="dotted" underlinecolor="red">dotted</txt>
    and
    <txt underline underlinestyle="dashed" underlinecolor="blue">dashed</txt>
    underlines.</txt
  >
  <txt font="body" testid="span-text"
    ><txt
      underline
      underlinestyle="dotted"
      color="accent"
      ontap={(tap) => measure("This word", tap)}>This word</txt
    >
    and
    <txt
      underline
      underlinestyle="dotted"
      color="accent"
      ontap={(tap) => measure("this longer phrase", tap)}
      >this longer phrase, which wraps onto the next line,</txt
    >
    report where they are when you tap them, and
    <txt
      background={pointing ? "yellow" : "clear"}
      onhover={(hover) => (pointing = hover.phase !== "exit")}>this one</txt
    >
    lights up under a trackpad pointer.</txt
  >
  <txt testid="span-result" font="caption" color="secondary">{tapped}</txt>
  <txt monospaceddigit font="title2">12:34</txt>
  <txt font="body"
    >Spans can use <txt fontname="Georgia-Italic">Georgia italic</txt> too.</txt
  >
  <txt fontname="Georgia" size={20} lang="tr">grafik geçmiş</txt>
</vstack>
