<script lang="ts">
  let status = $state("Unread");
</script>

<div class="flex flex-col items-start gap-4 w-fit p-4">
  <div
    class="flex items-center gap-3 w-fit p-4"
    testid="message"
    role="group"
    background="secondarySystemBackground"
    radius={12}
  >
    <sn-icon name="sf:envelope" />
    <div class="flex flex-col items-start gap-0.5 w-fit">
      <p weight="semibold">Weekly report</p>
      <p color="secondary">{status}</p>
    </div>
    <sn-actions>
      <button onclick={() => (status = "Read")}>Mark as read</button>
      <button onclick={() => (status = "Archived")}>Archive</button>
    </sn-actions>
  </div>
  <p color="secondary">
    To pick an action, turn on VoiceOver and swipe up or down on the message.
  </p>
</div>
