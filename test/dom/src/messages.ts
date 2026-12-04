export type Message = {
  id: number;
  from: string;
  subject: string;
  body: string;
};

export const messages: Array<Message> = [
  {
    id: 1,
    from: "Ada",
    subject: "Engine notes",
    body: "The analytical engine weaves algebraic patterns.",
  },
  {
    id: 2,
    from: "Grace",
    subject: "Compiler draft",
    body: "The first draft of the compiler is ready for review.",
  },
  {
    id: 3,
    from: "Edsger",
    subject: "On structure",
    body: "Simplicity is a prerequisite for reliability.",
  },
];
