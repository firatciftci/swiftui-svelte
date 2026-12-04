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
    <div class="flex items-center gap-2 w-full">
      <p>{message}</p>
      {#if flagged.includes(message)}
        <div class="flex-1"></div>
        <sn-icon name="sf:flag.fill" color="orange" label="Flagged" />
      {/if}
      <sn-swipe-actions fullswipe={false}>
        <button
          role="destructive"
          onclick={() =>
            (messages = messages.filter((other) => other !== message))}
        >
          <sn-label title="Delete" icon="sf:trash" />
        </button>
      </sn-swipe-actions>
      <sn-swipe-actions edge="leading">
        <button tint="orange" onclick={() => toggleFlag(message)}>
          <sn-label title="Flag" icon="sf:flag" />
        </button>
      </sn-swipe-actions>
    </div>
  {/each}
</sn-list>
