import type { AppError } from "./types.ts";

const emDash = decodeURIComponent("%E2%80%94");

export class HttpError {
  readonly status: number;
  readonly body: AppError;

  constructor(status: number, body: AppError) {
    if (!Number.isSafeInteger(status) || status < 400 || status > 599) {
      throw new Error(
        `HTTP error status codes must be between 400 and 599 ${emDash} ${String(status)} is invalid`,
      );
    }
    this.status = status;
    this.body = body;
  }
}

export class Redirect {
  readonly status: number;
  readonly location: string;

  constructor(status: number, location: string) {
    if (!Number.isSafeInteger(status) || status < 300 || status > 308) {
      throw new Error(
        `Redirect status codes must be between 300 and 308 ${emDash} ${String(status)} is invalid`,
      );
    }
    this.status = status;
    this.location = location;
  }
}

export function error(status: number, body: string | AppError): never {
  throw new HttpError(
    status,
    typeof body === "string" ? { message: body } : body,
  );
}

export function redirect(status: number, location: string): never {
  throw new Redirect(status, location);
}

export function isHttpError(
  value: unknown,
  status?: number,
): value is HttpError {
  return (
    value instanceof HttpError && (status == null || value.status === status)
  );
}

export function isRedirect(value: unknown): value is Redirect {
  return value instanceof Redirect;
}
