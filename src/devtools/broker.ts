import { Buffer } from "node:buffer";
import { randomBytes, timingSafeEqual } from "node:crypto";
import type { DevtoolsCall, Op, ReplyEnvelope } from "./protocol.ts";
import { devtoolsEvent } from "./protocol.ts";

type Pending = {
  token: string;
  resolve: (reply: ReplyEnvelope) => void;
  timer: ReturnType<typeof setTimeout>;
};

export type Broker = {
  call: (op: Op, timeoutMs: number) => Promise<ReplyEnvelope>;
  reply: (envelope: ReplyEnvelope, token: string) => boolean;
};

export function isSameSecret(given: string, expected: string): boolean {
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createBroker({
  send,
  hasApp,
}: {
  send: (call: DevtoolsCall) => void;
  hasApp: () => boolean;
}): Broker {
  const pending = new Map<number, Pending>();
  let nextID = 1;

  return {
    async call(op, timeoutMs) {
      const id = nextID++;
      if (!hasApp()) {
        return {
          id,
          ok: false,
          error: {
            code: "no_app",
            message:
              "No app is connected. Start the dev server with sveltenative ios, and open the app in the simulator.",
          },
        };
      }
      const token = randomBytes(16).toString("hex");
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          resolve({
            id,
            ok: false,
            error: {
              code: "timeout",
              message: `The app didn't answer ${op.op} within ${timeoutMs} ms.`,
            },
          });
        }, timeoutMs);
        pending.set(id, { token, resolve, timer });
        send({ id, token, op });
      });
    },
    reply(envelope, token) {
      const request = pending.get(envelope.id);
      if (request == null || !isSameSecret(token, request.token)) return false;
      clearTimeout(request.timer);
      pending.delete(envelope.id);
      request.resolve(envelope);
      return true;
    },
  };
}

export const devtoolsMessage = (
  call: DevtoolsCall,
): { type: "custom"; event: typeof devtoolsEvent; data: DevtoolsCall } => ({
  type: "custom",
  event: devtoolsEvent,
  data: call,
});
