<script lang="ts">
  let isEnabled = $state(true);
  let isAvailable = $state(false);
</script>

<vstack spacing={16} padding>
  <txt
    >When an external display connects, the system can show this card on it.</txt
  >
  <txt testid="accessory-availability" color="secondary"
    >{isAvailable
      ? "An external display is connected."
      : "No external display is connected."}</txt
  >
  <toggle testid="accessory-enabled" bind:checked={isEnabled}
    >Show on the external display</toggle
  >
  <ios:scene-accessory
    bind:enabled={isEnabled}
    onavailabilitychange={(available) => (isAvailable = available)}
  >
    <vstack padding background="indigo">
      <txt testid="accessory-content" font="largeTitle" color="white"
        >Up next: Quarterly review</txt
      >
    </vstack>
  </ios:scene-accessory>
</vstack>
