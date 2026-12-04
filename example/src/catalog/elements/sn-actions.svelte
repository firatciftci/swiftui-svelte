<script lang="ts">
  let status = $state("Unread");
</script>

<vstack spacing={16} padding alignment="leading">
  <hstack
    testid="message"
    role="group"
    spacing={12}
    padding
    background="secondarySystemBackground"
    radius={12}
  >
    <sn-icon name="sf:envelope" />
    <vstack alignment="leading">
      <p weight="semibold">Weekly report</p>
      <p color="secondary">{status}</p>
    </vstack>
    <sn-actions>
      <button onclick={() => (status = "Read")}>Mark as read</button>
      <button onclick={() => (status = "Archived")}>Archive</button>
    </sn-actions>
  </hstack>
  <p color="secondary">
    To pick an action, turn on VoiceOver and swipe up or down on the message.
  </p>
</vstack>
