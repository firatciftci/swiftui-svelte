<script lang="ts">
  const { onclose }: { onclose: () => void } = $props();

  const mailboxes = [
    {
      id: "inbox",
      title: "Inbox",
      icon: "sf:tray" as const,
      messages: [
        {
          id: 1,
          subject: "Lunch on Friday?",
          body: "There's a new place by the park. Want to try it at noon?",
        },
        {
          id: 2,
          subject: "Your order has shipped",
          body: "Your package is on its way and should arrive on Tuesday.",
        },
      ],
    },
    {
      id: "archive",
      title: "Archive",
      icon: "sf:archivebox" as const,
      messages: [
        {
          id: 3,
          subject: "Trip photos",
          body: "Here are the photos from the lake. The sunset ones came out great.",
        },
      ],
    },
    {
      id: "drafts",
      title: "Drafts",
      icon: "sf:doc" as const,
      messages: [
        {
          id: 4,
          subject: "Notes for the meeting",
          body: "Start with the release date, then go over the open bugs.",
        },
      ],
    },
  ];

  let mailboxId = $state<string | null>(null);
  let messageId = $state<number | null>(null);
  let column = $state<"sidebar" | "content" | "detail">("sidebar");
  let visibility = $state<"automatic" | "all" | "doubleColumn" | "detailOnly">(
    "all",
  );

  const mailbox = $derived(mailboxes.find((box) => box.id === mailboxId));
  const message = $derived(
    mailbox?.messages.find((item) => item.id === messageId),
  );
</script>

<sn-split
  testid="mail"
  variant="balanced"
  bind:visibility
  bind:compactcolumn={column}
>
  <sn-screen title="Mailboxes" columnwidth={{ min: 200, ideal: 240, max: 320 }}>
    <sn-list>
      {#each mailboxes as box (box.id)}
        <button
          onclick={() => {
            mailboxId = box.id;
            messageId = null;
            column = "content";
          }}
        >
          <sn-label title={box.title} icon={box.icon} />
        </button>
      {/each}
    </sn-list>
    <sn-toolbar placement="cancellationAction">
      <button onclick={onclose}>Done</button>
    </sn-toolbar>
  </sn-screen>
  <sn-screen title={mailbox?.title ?? ""}>
    {#if mailbox == null}
      <sn-empty
        title="No mailbox selected"
        icon="sf:tray"
        description="Pick a mailbox to see its messages."
      />
    {:else}
      <sn-list>
        {#each mailbox.messages as item (item.id)}
          <button
            onclick={() => {
              messageId = item.id;
              column = "detail";
            }}
          >
            {item.subject}
          </button>
        {/each}
      </sn-list>
    {/if}
  </sn-screen>
  <sn-screen title={message?.subject ?? ""} titledisplaymode="inline">
    {#if message == null}
      <sn-empty
        title="No message selected"
        icon="sf:envelope"
        description="Pick a message to read it here."
      />
      <p testid="split-state" font="footnote" color="secondary">
        {visibility}
        {column}
      </p>
    {:else}
      <div class="overflow-y-auto">
        <p testid="message-body" padding>{message.body}</p>
      </div>
    {/if}
  </sn-screen>
</sn-split>
