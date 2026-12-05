<script lang="ts">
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
      ],
    })),
  );

  let path: Array<string | number> = $state([]);

  const thread = $derived(
    path.length > 0 ? threads[Number(path[0])] : undefined,
  );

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
    thread.replies += 1;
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
    <sn-screen title={thread.name} titledisplaymode="inline" backbuttonhidden>
      <div
        style="display: flex; flex-direction: column; align-items: center; gap: 0px; width: 100%; height: 100%"
      >
        <div
          style="display: flex; align-items: center; gap: 8px; align-self: stretch; padding: 16px"
        >
          <button testid="chat.back" onclick={() => (path = [])}>Back</button>
          <div style="flex: 1 1 0%"></div>
        </div>
        <div
          style="flex: 1 1 0%; align-self: stretch; overflow-y: auto"
          anchor="bottom"
        >
          <div
            style="display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; padding: 16px"
          >
            {#each thread.messages as message, index (index)}
              <p
                testid="chat.message.{index}"
                maxwidth="infinity"
                framealignment={message.isOutgoing ? "trailing" : "leading"}
              >
                {message.text}
              </p>
            {/each}
          </div>
        </div>
        <div
          style="display: flex; align-items: center; gap: 8px; align-self: stretch; padding: 16px"
        >
          <input
            style="flex: 1 1 0%"
            testid="chat.input"
            placeholder="Message"
            enterkeyhint="send"
            bind:value={thread.draft}
          />
          <button
            testid="chat.send"
            disabled={thread.draft.trim() === ""}
            onclick={send}
          >
            Send
          </button>
        </div>
      </div>
    </sn-screen>
  {/if}
</sn-stack>
