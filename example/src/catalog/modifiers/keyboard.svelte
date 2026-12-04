<script lang="ts">
  let saves = $state(0);
  let closes = $state(0);
  let position = $state(0);
  let lastKey = $state("none");
  let trackFocused = $state(false);
  let name = $state("");
  let naming = $state(false);
  let saved = $state("nothing");
  let query = $state("");
  let searches = $state(0);
</script>

<div class="overflow-y-auto">
  <vstack spacing={16} padding alignment="leading">
    <p font="headline">Shortcuts</p>
    <div class="flex items-center gap-3 w-fit">
      <button variant="bordered" shortcut="cmd+s" onclick={() => (saves += 1)}
        >Save</button
      >
      <button variant="bordered" shortcut="cancel" onclick={() => (closes += 1)}
        >Close</button
      >
    </div>
    <p testid="shortcut-result" font="caption" color="secondary">
      Saves: {saves}, closes: {closes}
    </p>
    <p font="headline">Key presses</p>
    <div
      class="flex items-center gap-2 w-fit p-4"
      testid="track"
      focusable
      focused={trackFocused}
      onfocus={() => (trackFocused = true)}
      onblur={() => (trackFocused = false)}
      keys={["left", "right"]}
      onkeydown={(event) => {
        position += event.key === "ArrowRight" ? 1 : -1;
        lastKey = [
          ...(event.metaKey ? ["cmd"] : []),
          ...(event.shiftKey ? ["shift"] : []),
          ...(event.altKey ? ["option"] : []),
          ...(event.ctrlKey ? ["ctrl"] : []),
          event.key,
        ].join("+");
      }}
      background={trackFocused ? "mint" : "quaternarySystemFill"}
      radius={8}
    >
      <p>Press ← or → to move: {position}</p>
    </div>
    <button variant="bordered" onclick={() => (trackFocused = true)}
      >Focus the track</button
    >
    <p testid="keypress-result" font="caption" color="secondary">
      Position: {position}, last key: {lastKey}
    </p>
    <p font="headline">Submitting a form</p>
    <vstack spacing={8} onsubmit={() => (saved = name)}>
      <input
        testid="name-field"
        placeholder="Name"
        bind:value={name}
        bind:focused={naming}
      />
      {#if naming}
        <p font="caption" color="secondary">Press Return to save the name.</p>
      {/if}
      <vstack ios:submit-scope>
        <input
          testid="search-field"
          placeholder="Search"
          bind:value={query}
          onchange={() => (searches += 1)}
        />
      </vstack>
    </vstack>
    <p testid="submit-result" font="caption" color="secondary">
      Saved: {saved}, searches: {searches}
    </p>
  </vstack>
</div>
