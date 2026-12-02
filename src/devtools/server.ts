import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { realpathSync, rmSync } from "node:fs";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { homedir, networkInterfaces } from "node:os";
import path from "node:path";
import type { DevtoolsCall, DevtoolsError, ReplyEnvelope } from "./protocol.ts";
import { createBroker, isSameSecret } from "./broker.ts";
import {
  devtoolsCallPath,
  devtoolsReplyPath,
  errorCodes,
  isJSONRequest,
  timeoutFor,
} from "./protocol.ts";
import { parseOp } from "./schema.ts";
import { mapLogsReply } from "./sourcemap.ts";

const bodyLimit = 64 * 1024 * 1024;

export const devtoolsRoutes = new Set([devtoolsCallPath, devtoolsReplyPath]);

export function discoveryFile(root: string): string {
  const key = createHash("sha256")
    .update(realpathSync(root))
    .digest("hex")
    .slice(0, 32);
  return path.join(homedir(), ".sveltenative", "devtools", `${key}.json`);
}

function isSameHost(address: string | undefined): boolean {
  if (address == null) return false;
  const plain = address.replace(/^::ffff:/, "");
  if (plain === "::1" || plain.startsWith("127.")) return true;
  const addresses = Object.values(networkInterfaces()).flatMap(
    (entries) => entries ?? [],
  );
  return addresses.some((entry) => entry.address === plain);
}

export function isLocalClient(request: IncomingMessage): boolean {
  const { origin } = request.headers;
  return (
    isSameHost(request.socket.remoteAddress) &&
    request.headers["sec-fetch-site"] == null &&
    (origin == null || origin.startsWith("sveltenative://"))
  );
}

class RequestError extends Error {
  readonly status: number;
  readonly error: DevtoolsError;

  constructor(status: number, error: DevtoolsError) {
    super(error.message);
    this.status = status;
    this.error = error;
  }
}

async function readJSON(request: IncomingMessage): Promise<unknown> {
  let text = "";
  request.setEncoding("utf8");
  for await (const chunk of request) {
    text += String(chunk);
    if (text.length > bodyLimit)
      throw new RequestError(413, {
        code: "invalid",
        message: "The request body is too large.",
      });
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new RequestError(400, {
      code: "invalid",
      message: "The request body isn't JSON.",
    });
  }
}

function field(value: unknown, name: string): unknown {
  return typeof value === "object" && value != null
    ? (Reflect.get(value, name) as unknown)
    : undefined;
}

function envelope(body: unknown): ReplyEnvelope | null {
  const id = field(body, "id");
  if (typeof id !== "number") return null;
  const ok = field(body, "ok");
  if (ok === true) return { id, ok, result: field(body, "result") };
  const error = field(body, "error");
  const code = errorCodes.find(
    (candidate) => candidate === field(error, "code"),
  );
  const message = field(error, "message");
  if (ok !== false || typeof message !== "string" || code == null) return null;
  return { id, ok, error: { code, message } };
}

export function createDevtoolsServer({
  send,
  hasApp,
  outFile,
  root,
}: {
  send: (call: DevtoolsCall) => void;
  hasApp: () => boolean;
  outFile: string;
  root: string;
}): {
  handle: (
    route: string,
    request: IncomingMessage,
    response: ServerResponse,
  ) => Promise<void>;
  publish: (url: string) => Promise<void>;
  unpublish: () => void;
} {
  const token = randomBytes(32).toString("base64url");
  const broker = createBroker({ send, hasApp });

  const answer = async (
    route: string,
    request: IncomingMessage,
  ): Promise<unknown> => {
    if (!isLocalClient(request))
      throw new RequestError(403, {
        code: "unauthorized",
        message:
          "Devtools only answer requests from the machine that runs the dev server.",
      });
    if (!isJSONRequest(request.headers["content-type"]))
      throw new RequestError(415, {
        code: "invalid",
        message: "Send devtools requests as application/json.",
      });
    if (route === devtoolsReplyPath) {
      const body = await readJSON(request);
      const reply = envelope(body);
      const callToken = field(body, "token");
      if (
        reply == null ||
        typeof callToken !== "string" ||
        !broker.reply(reply, callToken)
      )
        throw new RequestError(403, {
          code: "unauthorized",
          message: "The reply doesn't match a pending call.",
        });
      return {};
    }
    const presented = /^Bearer (\S+)$/.exec(
      request.headers.authorization ?? "",
    )?.[1];
    if (!isSameSecret(presented ?? "", token))
      throw new RequestError(401, {
        code: "unauthorized",
        message:
          "If the devtools token is missing or out of date, try again; if this keeps happening, restart the dev server.",
      });
    const op = parseOp(field(await readJSON(request), "op"));
    if (op == null)
      throw new RequestError(400, {
        code: "invalid",
        message: "The operation doesn't match the devtools protocol.",
      });
    const reply = await broker.call(op, timeoutFor(op));
    return op.op === "logs" ? mapLogsReply(reply, { outFile, root }) : reply;
  };

  return {
    async handle(route, request, response) {
      response.setHeader("Content-Type", "application/json");
      try {
        response.end(JSON.stringify(await answer(route, request)));
      } catch (error) {
        if (!(error instanceof RequestError)) throw error;
        response.statusCode = error.status;
        response.end(JSON.stringify({ id: 0, ok: false, error: error.error }));
      }
    },
    async publish(url) {
      const file = discoveryFile(root);
      await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
      await writeFile(file, `${JSON.stringify({ url, token })}\n`, {
        mode: 0o600,
      });
      await chmod(file, 0o600);
    },
    unpublish() {
      rmSync(discoveryFile(root), { force: true });
    },
  };
}
