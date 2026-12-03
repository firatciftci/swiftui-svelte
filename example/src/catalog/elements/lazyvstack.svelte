<script lang="ts">
  const letters = ["A", "B", "C", "D"];
  const numbers = Array.from({ length: 12 }, (_, index) => index + 1);
</script>

<div class="overflow-y-auto">
  <lazyvstack alignment="leading" spacing={8} pinned="headers">
    {#each letters as letter (letter)}
      <sn-section>
        <header>
          <p
            font="headline"
            padding={8}
            maxwidth="infinity"
            framealignment="leading"
            background="bar"
          >
            {letter}
          </p>
        </header>
        {#each numbers as number (number)}
          <p padding={{ horizontal: 8 }}>{letter}{number}</p>
        {/each}
      </sn-section>
    {/each}
  </lazyvstack>
</div>
