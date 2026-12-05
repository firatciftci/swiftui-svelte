<script lang="ts">
  let isEnabled = $state(true);
  let isAvailable = $state(false);
</script>

<div class="flex flex-col items-center gap-4 w-full p-4">
  <p>When an external display connects, the system can show this card on it.</p>
  <p testid="accessory-availability" color="secondary">
    {isAvailable
      ? "An external display is connected."
      : "No external display is connected."}
  </p>
  <label class="w-full"
    ><input
      type="checkbox"
      testid="accessory-enabled"
      bind:checked={isEnabled}
    />Show on the external display</label
  >
  <ios:scene-accessory
    bind:enabled={isEnabled}
    onavailabilitychange={({ detail: available }) => (isAvailable = available)}
  >
    <div
      class="flex flex-col items-center gap-0.5 w-fit p-4"
      background="indigo"
    >
      <p testid="accessory-content" font="largeTitle" color="white">
        Up next: Quarterly review
      </p>
    </div>
  </ios:scene-accessory>
</div>
