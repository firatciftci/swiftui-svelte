import type { PageLoadEvent } from "@sveltenative/core/kit";
import { error } from "@sveltenative/core/kit";
import type { Message } from "../../../messages.ts";
import { messages } from "../../../messages.ts";

export function load({ params }: PageLoadEvent<{ id: string }>): {
  message: Message;
} {
  const message = messages.find((item) => item.id === Number(params.id));
  if (message == null) error(404, "There's no message with that ID.");
  return { message };
}
