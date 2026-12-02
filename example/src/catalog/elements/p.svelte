<script lang="ts">
  let saved = $state("");
</script>

<h1>Large title</h1>
<h2>Second title</h2>
<h3>Third title</h3>
<h4>Fourth title</h4>
<p>
  A paragraph with <strong>bold</strong>, <em>italic</em>, <code>code</code>,
  and <span class="text-red-500">a span</span>.
</p>
<p lines={2} truncation="tail">
  A paragraph that stops after two lines, with its tail cut off when it doesn't
  fit.
</p>
<p alignment="center" balanced>
  A centered paragraph whose lines come out an even width.
</p>
<p selectable>Select and copy this paragraph.</p>
<p markdown>Renders **bold** and *italic* as Markdown.</p>
<p>{saved === "" ? "Nothing saved yet" : `Saved: ${saved}`}</p>
