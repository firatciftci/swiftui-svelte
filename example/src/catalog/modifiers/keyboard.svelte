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

<scrollview>
  <vstack spacing={16} padding alignment="leading">
    <txt font="headline">Shortcuts</txt>
    <hstack spacing={12}>
      <button variant="bordered" shortcut="cmd+s" onclick={() => (saves += 1)}
        >Save</button
      >
      <button variant="bordered" shortcut="cancel" onclick={() => (closes += 1)}
        >Close</button
      >
    </hstack>
    <txt testid="shortcut-result" font="caption" color="secondary"
      >Saves: {saves}, closes: {closes}</txt
    >
    <txt font="headline">Key presses</txt>
    <hstack
      testid="track"
      focusable
      focused={trackFocused}
      onfocus={() => (trackFocused = true)}
      onblur={() => (trackFocused = false)}
      keys={["left", "right"]}
      onkeypress={(press) => {
        position += press.key === "right" ? 1 : -1;
        lastKey = [...press.modifiers, press.key].join("+");
      }}
      padding
      background={trackFocused ? "mint" : "quaternarySystemFill"}
      radius={8}
    >
      <txt>Press ← or → to move: {position}</txt>
    </hstack>
    <button variant="bordered" onclick={() => (trackFocused = true)}
      >Focus the track</button
    >
    <txt testid="keypress-result" font="caption" color="secondary"
      >Position: {position}, last key: {lastKey}</txt
    >
    <txt font="headline">Submitting a form</txt>
    <vstack spacing={8} onsubmit={() => (saved = name)}>
      <textfield
        testid="name-field"
        placeholder="Name"
        bind:value={name}
        bind:focused={naming}
      />
      {#if naming}
        <txt font="caption" color="secondary"
          >Press Return to save the name.</txt
        >
      {/if}
      <vstack submitscope>
        <textfield
          testid="search-field"
          placeholder="Search"
          bind:value={query}
          onsubmit={() => (searches += 1)}
        />
      </vstack>
    </vstack>
    <txt testid="submit-result" font="caption" color="secondary"
      >Saved: {saved}, searches: {searches}</txt
    >
  </vstack>
</scrollview>
