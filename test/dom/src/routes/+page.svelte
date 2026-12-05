<script lang="ts">
  import { useScreen } from "@sveltenative/core/kit";
  import { messages } from "../messages.ts";

  const screen = useScreen();
  screen.title = "Inbox";

  let count = $state(0);
</script>

<div class="flex flex-col items-start gap-3 w-full" testid="column">
  <sn-label title="Unread" testid="unread">
    <sn-icon><span testid="unread-icon">●</span></sn-icon>
  </sn-label>
  <div class="flex items-center gap-2 w-full" testid="row">
    <span class="font-bold" testid="sender">Ada</span>
    <div class="flex-1"></div>
    <span testid="subject">Engine notes</span>
  </div>
  <div class="relative size-10" testid="layers">
    <div
      class="flex items-center justify-center gap-2 h-10 w-10"
      testid="under"
    ></div>
    <span class="absolute inset-0 text-center" testid="over">3</span>
  </div>
  <div class="flex w-40 items-center gap-2 p-1" testid="boxes">
    <div class="size-4 shrink-0" testid="box"></div>
    <div class="h-2 flex-1" testid="filler"></div>
  </div>
  <button testid="count" onclick={() => (count += 1)}>Count: {count}</button>
  <a href="/settings">Settings</a>
  <a href="/terms.pdf">Terms</a>
  {#each messages as message (message.id)}
    <a href="/messages/{message.id}" testid="message-{message.id}"
      >{message.from}: {message.subject}</a
    >
  {/each}
</div>
