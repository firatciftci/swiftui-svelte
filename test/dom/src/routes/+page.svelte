<script lang="ts">
  import { useScreen } from "@sveltenative/swiftui/kit";

  const screen = useScreen();
  screen.title = "Inbox";

  let count = $state(0);
</script>

<vstack alignment="leading" spacing={12} testid="column">
  <sn-label title="Unread" testid="unread">
    <sn-icon><span testid="unread-icon">●</span></sn-icon>
  </sn-label>
  <hstack testid="row">
    <span class="font-bold" testid="sender">Ada</span>
    <div class="flex-1"></div>
    <span testid="subject">Engine notes</span>
  </hstack>
  <zstack testid="layers">
    <hstack class="h-10 w-10" testid="under"></hstack>
    <span testid="over">3</span>
  </zstack>
  <button testid="count" onclick={() => (count += 1)}>Count: {count}</button>
  <a href="/settings">Settings</a>
</vstack>
