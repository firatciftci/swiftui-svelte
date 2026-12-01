<script lang="ts">
  import Markdown from "svelte-exmarkdown";

  const md =
    "# Title\n\nSome **bold** text and a [link](https://svelte.dev).\n\n- one\n- two";
</script>

<Markdown {md} />
