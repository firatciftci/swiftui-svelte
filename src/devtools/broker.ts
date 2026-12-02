import type { DevtoolsError, Op, ReplyEnvelope } from "./protocol.ts";
import { devtoolsEvent } from "./protocol.ts";

type Pending = {
  resolve: (reply: ReplyEnvelope) => void;
  timer: ReturnType<typeof setTimeout>;
};

export type Broker = {
  call: (op: Op, timeoutMs: number) => Promise<ReplyEnvelope>;
  reply: (envelope: ReplyEnvelope) => void;
};

function fail(id: number, error: DevtoolsError): ReplyEnvelope {
  return { id, ok: false, error };
}

export function createBroker({
  send,
  hasApp,
}: {
  send: (payload: { id: number; op: Op }) => void;
  hasApp: () => boolean;
}): Broker {
  const pending = new Map<number, Pending>();
  let nextID = 1;

  return {
    async call(op, timeoutMs) {
      const id = nextID++;
      if (!hasApp()) {
        return fail(id, {
          code: "no_app",
          message:
            "No app is connected. Start the dev server with sveltenative ios, and open the app in the simulator.",
        });
      }
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          resolve(
            fail(id, {
              code: "timeout",
              message: `The app didn't answer ${op.op} within ${timeoutMs} ms.`,
            }),
          );
        }, timeoutMs);
        pending.set(id, { resolve, timer });
        send({ id, op });
      });
    },
    reply(envelope) {
      const request = pending.get(envelope.id);
      if (request == null) return;
      clearTimeout(request.timer);
      pending.delete(envelope.id);
      request.resolve(envelope);
    },
  };
}

export const devtoolsMessage = (payload: {
  id: number;
  op: Op;
}): { type: "custom"; event: typeof devtoolsEvent; data: typeof payload } => ({
  type: "custom" as const,
  event: devtoolsEvent,
  data: payload,
});
