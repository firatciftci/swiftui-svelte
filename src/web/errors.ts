import { EventShim } from "./events.ts";

export class ErrorEventShim extends EventShim {
  readonly message: string;
  readonly filename: string;
  readonly lineno: number;
  readonly colno: number;
  readonly error: unknown;

  constructor(type: string, init: ErrorEventInit = {}) {
    super(type, init);
    this.message = init.message ?? "";
    this.filename = init.filename ?? "";
    this.lineno = init.lineno ?? 0;
    this.colno = init.colno ?? 0;
    this.error = init.error ?? null;
  }
}

export class PromiseRejectionEventShim extends EventShim {
  readonly promise: Promise<unknown>;
  readonly reason: unknown;

  constructor(type: string, init: PromiseRejectionEventInit) {
    super(type, init);
    this.promise = init.promise;
    this.reason = init.reason;
  }
}

const reporting = {
  isActive: false,
  toHost: (error: unknown): void => {
    setTimeout(() => {
      throw error;
    }, 0);
  },
};

export function useHostReport(report: (error: unknown) => void): void {
  reporting.toHost = report;
}

function isUnhandled(event: EventShim): boolean {
  if (typeof dispatchEvent !== "function" || reporting.isActive) return true;
  reporting.isActive = true;
  try {
    return dispatchEvent(event as Event);
  } finally {
    reporting.isActive = false;
  }
}

function describe(error: unknown): string {
  try {
    return String(error);
  } catch {
    return "Uncaught exception";
  }
}

export function reportException(error: unknown): void {
  const event = new ErrorEventShim("error", {
    message: describe(error),
    error,
    cancelable: true,
  });
  if (isUnhandled(event)) reporting.toHost(error);
}

export function reportRejection(
  promise: Promise<unknown>,
  reason: unknown,
): void {
  const event = new PromiseRejectionEventShim("unhandledrejection", {
    promise,
    reason,
    cancelable: true,
  });
  if (isUnhandled(event)) reporting.toHost(reason);
}
