# Chat

The app has two screens, Conversations and Thread: a conversation list and a thread. The thread shows a transcript and a composer, which appends the user's message and an immediate scripted reply, with chat state kept in memory only.

## Fixtures

There are three contacts: "Mina Park", "Jonah Pike", and "Study group".

Each thread starts with the same four messages, in this order:

0. Incoming: "Are we still on for today?"
1. Outgoing: "Yes, 3 o'clock works."
2. Incoming: "Great. Bring the notes."
3. Outgoing: "Will do."

Replies come from a fixed list, which each thread uses in order: "Sounds good.", "Thanks for letting me know.", and "Got it." Each thread starts at the first reply, and a reply appears immediately after the user sends a message, with no delay.

## Identifiers

- `chat.thread.<i>`: the button that opens conversation `i`, whose label is the contact's name.
- `chat.back`: returns from a thread to the conversation list.
- `chat.message.<k>`: the text of message `k` in the open thread, with messages numbered in order of appearance.
- `chat.input`: the composer text field.
- `chat.send`: the send button, which is enabled only when the composer has text other than spaces.

## Behavior

Sending trims the composer's text and appends it as an outgoing message, then clears the composer and appends the next reply as an incoming message.

## Acceptance tests

**CHAT-1: the conversation list.** `chat.thread.0` reads "Mina Park", `chat.thread.1` reads "Jonah Pike", and `chat.thread.2` reads "Study group".

**CHAT-2: the transcript.** Open `chat.thread.0` and check that `chat.message.0` reads "Are we still on for today?", `chat.message.3` reads "Will do.", and `chat.message.4` doesn't exist.

**CHAT-3: whitespace stays disabled.** Type " " into `chat.input`, then check that `chat.send` is disabled.

**CHAT-4: sending.** Type " Be there at 3. " into `chat.input` and tap `chat.send`. Then `chat.input` reads empty, `chat.message.4` reads "Be there at 3.", and `chat.message.5` reads "Sounds good.".

**CHAT-5: threads keep their own messages.** Send "Hello" in thread 0, then tap `chat.back` and open `chat.thread.1`, and check that `chat.message.4` doesn't exist and `chat.message.3` reads "Will do."
