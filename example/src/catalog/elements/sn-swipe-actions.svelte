<script lang="ts">
  let messages = $state(["Lunch?", "Invoice", "Photos"]);
  let flagged: Array<string> = $state([]);

  function toggleFlag(message: string) {
    flagged = flagged.includes(message)
      ? flagged.filter((other) => other !== message)
      : [...flagged, message];
  }
</script>

<sn-list>
  {#each messages as message (message)}
    <hstack>
      <txt>{message}</txt>
      {#if flagged.includes(message)}
        <spacer />
        <sn-icon name="sf:flag.fill" color="orange" label="Flagged" />
      {/if}
      <sn-swipe-actions fullswipe={false}>
        <button
          role="destructive"
          onclick={() =>
            (messages = messages.filter((other) => other !== message))}
        >
          <sn-label title="Delete" symbol="trash" />
        </button>
      </sn-swipe-actions>
      <sn-swipe-actions edge="leading">
        <button tint="orange" onclick={() => toggleFlag(message)}>
          <sn-label title="Flag" symbol="flag" />
        </button>
      </sn-swipe-actions>
    </hstack>
  {/each}
</sn-list>
