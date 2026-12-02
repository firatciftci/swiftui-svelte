<script lang="ts">
  type Message = { text: string; isOutgoing: boolean };

  const contacts = ["Mina Park", "Jonah Pike", "Study group"];
  const replies = ["Sounds good.", "Thanks for letting me know.", "Got it."];

  const threads = $state(
    contacts.map((name) => ({
      name,
      replies: 0,
      draft: "",
      messages: [
        { text: "Are we still on for today?", isOutgoing: false },
        { text: "Yes, 3 o'clock works.", isOutgoing: true },
        { text: "Great. Bring the notes.", isOutgoing: false },
        { text: "Will do.", isOutgoing: true },
      ] as Array<Message>,
    })),
  );

  let path: Array<string | number> = $state([]);

  const thread = $derived(threads[Number(path[0])]);

  function send(): void {
    if (thread == null) return;
    const text = thread.draft.trim();
    if (text === "") return;
    thread.messages.push({ text, isOutgoing: true });
    thread.draft = "";
    thread.messages.push({
      text: replies[thread.replies % replies.length] ?? "",
      isOutgoing: false,
    });
    thread.replies++;
  }
</script>

<sn-stack bind:path>
  <sn-screen title="Conversations">
    <sn-list>
      {#each threads as { name }, index (name)}
        <button testid="chat.thread.{index}" onclick={() => (path = [index])}>
          {name}
        </button>
      {/each}
    </sn-list>
  </sn-screen>
  {#if thread != null}
    <sn-screen title={thread.name} backbuttonhidden>
      <vstack spacing={0}>
        <hstack padding>
          <button testid="chat.back" onclick={() => (path = [])}>Back</button>
          <spacer />
        </hstack>
        <scrollview>
          <vstack spacing={8} padding>
            {#each thread.messages as message, index (index)}
              <hstack>
                {#if message.isOutgoing}
                  <spacer />
                {/if}
                <p testid="chat.message.{index}">{message.text}</p>
                {#if !message.isOutgoing}
                  <spacer />
                {/if}
              </hstack>
            {/each}
          </vstack>
        </scrollview>
        <hstack spacing={8} padding>
          <input
            testid="chat.input"
            placeholder="Message"
            bind:value={thread.draft}
            onchange={send}
          />
          <button
            testid="chat.send"
            disabled={thread.draft.trim() === ""}
            onclick={send}
          >
            Send
          </button>
        </hstack>
      </vstack>
    </sn-screen>
  {/if}
</sn-stack>
