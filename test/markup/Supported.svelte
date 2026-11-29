<script lang="ts">
  import { fade } from "svelte/transition";
  let presented = $state(false);
  let color = $state("#FF9500");
  let tag: string = "txt";
  let shown = $state(true);
</script>

<svelte:boundary>
  <vstack padding={8}>
    {#if shown}<txt transition:fade>Saved</txt>{/if}
    <h1 color="blue">Title</h1>
    <p font="body" whitespace="pre-line">
      Some <b>bold</b>, <a href="https://example.com" underline>a link</a>, and
      <code>code</code>.<br />Next line.
    </p>
    <ul><li>One</li></ul>
    <ol start={3}><li>Three</li></ol>
    <table>
      <thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody>
    </table>
    <img src="https://example.com/a.png" alt="A photo" fit="fill" />
    <hr padding={4} />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      class="size-6"
      aria-hidden="true"
    >
      <title>Icon</title>
      <g transform="translate(2 2)" opacity="0.5"><path d="M0 0L10 10" /></g>
      <circle cx="12" cy="12" r="10" fill="steelblue" />
      <rect x={1} y={1} width={4} height={4} rx="1" />
      <polygon points="0,0 4,0 2,4" style="fill: red" />
      <text x="12" y="12" text-anchor="middle" font-size="1.5em"
        >A<tspan>B</tspan></text
      >
    </svg>
    <sectionview
      ><header><txt>Header</txt></header>
      <footer><txt>Footer</txt></footer></sectionview
    >
    <picker><label><txt>Pick</txt></label></picker>
    <colorpicker bind:value={color} />
    <svelte:element this={tag}>Dynamic</svelte:element>
    {#if presented}<sheet bind:presented><txt>Sheet</txt></sheet>{/if}
  </vstack>
</svelte:boundary>
