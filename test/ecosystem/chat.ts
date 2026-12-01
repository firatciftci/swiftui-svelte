const events = [
  { type: "start", messageId: "reply" },
  { type: "text-start", id: "text" },
  { type: "text-delta", id: "text", delta: "Hello" },
  { type: "text-delta", id: "text", delta: " there" },
  { type: "text-end", id: "text" },
  { type: "finish" },
];
const lines = events.map((event) => `data: ${JSON.stringify(event)}\n\n`);

export const chunks = [
  lines.slice(0, 3).join(""),
  ...lines.slice(3),
  "data: [DONE]\n\n",
];
