<script lang="ts">
  import { Chat } from "@ai-sdk/svelte";
  import { DefaultChatTransport } from "ai";

  const { api }: { api: string } = $props();

  // svelte-ignore state_referenced_locally
  const chat = new Chat({ transport: new DefaultChatTransport({ api }) });
</script>

<button testid="send" onclick={() => chat.sendMessage({ text: "Hi" })}
  >Send</button
>
<txt testid="status">{chat.status}</txt>
{#each chat.messages as message (message.id)}
  <txt testid={message.role}>
    {message.parts
      .map((part) => (part.type === "text" ? part.text : ""))
      .join("")}
  </txt>
{/each}
