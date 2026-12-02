export type ClockMode = "real" | "virtual";

export type ClockStatus = { mode: ClockMode; now: number };

type Timer = {
  id: number;
  callback: (...args: Array<unknown>) => unknown;
  args: Array<unknown>;
  delay: number;
  isRepeating: boolean;
  isFrame: boolean;
  due: number;
  native: unknown;
};

const frameInterval = 1000 / 60;
const realSetTimeout = setTimeout;
const realClearTimeout = clearTimeout;
const realRequestFrame = requestAnimationFrame;
const realCancelFrame = cancelAnimationFrame;
const RealDate = Date;
const realDateNow = (): number => RealDate.now();
const realPerformanceNow = performance.now.bind(performance);
const timeOrigin = realDateNow() - realPerformanceNow();

const timers = new Map<number, Timer>();
const state = { nextID: 1, isVirtual: false, virtualNow: 0 };

export function clockNow(): number {
  return state.isVirtual ? state.virtualNow : realDateNow();
}

export function clockPerformanceNow(): number {
  return state.isVirtual ? state.virtualNow - timeOrigin : realPerformanceNow();
}

function arm(timer: Timer): void {
  timer.native = realSetTimeout(
    () => {
      expire(timer.id);
    },
    Math.max(timer.due - realDateNow(), 0),
  );
}

function disarm(timer: Timer): void {
  if (timer.isFrame) {
    if (timer.native != null) realCancelFrame(timer.native as number);
  } else if (timer.native != null) {
    realClearTimeout(timer.native as ReturnType<typeof setTimeout>);
  }
  timer.native = null;
}

function expire(id: number): void {
  const timer = timers.get(id);
  if (timer == null) return;
  if (timer.isRepeating) {
    timer.due = clockNow() + Math.max(timer.delay, 1);
    if (!state.isVirtual) arm(timer);
  } else {
    timers.delete(id);
  }
  timer.callback(...timer.args);
}

function requestFrame(callback: unknown): number {
  if (typeof callback !== "function") return 0;
  const frame = callback as FrameRequestCallback;
  const id = state.nextID++;
  const timer: Timer = {
    id,
    callback: () => {
      timers.delete(id);
      frame(clockPerformanceNow());
    },
    args: [],
    delay: 0,
    isRepeating: false,
    isFrame: true,
    due: clockNow() + frameInterval,
    native: null,
  };
  timers.set(id, timer);
  if (!state.isVirtual) timer.native = realRequestFrame(() => expire(id));
  return id;
}

function schedule(
  callback: unknown,
  delay: unknown,
  args: Array<unknown>,
  isRepeating: boolean,
): number {
  if (typeof callback !== "function") return 0;
  const id = state.nextID++;
  const wait = Math.max(Number(delay) || 0, 0);
  const timer: Timer = {
    id,
    callback: callback as Timer["callback"],
    args,
    delay: wait,
    isRepeating,
    isFrame: false,
    due: clockNow() + wait,
    native: null,
  };
  timers.set(id, timer);
  if (!state.isVirtual) arm(timer);
  return id;
}

function cancel(id: unknown): void {
  if (typeof id !== "number") return;
  const timer = timers.get(id);
  if (timer == null) return;
  disarm(timer);
  timers.delete(id);
}

export function pauseClock(): void {
  if (state.isVirtual) return;
  state.virtualNow = realDateNow();
  for (const timer of timers.values()) {
    timer.due = state.virtualNow + Math.max(timer.due - state.virtualNow, 0);
    disarm(timer);
  }
  state.isVirtual = true;
}

export function resumeClock(): void {
  if (!state.isVirtual) return;
  const current = realDateNow();
  state.isVirtual = false;
  for (const timer of timers.values()) {
    timer.due = current + Math.max(timer.due - state.virtualNow, 0);
    if (timer.isFrame) timer.native = realRequestFrame(() => expire(timer.id));
    else arm(timer);
  }
}

function nextDue(limit: number): Timer | null {
  let next: Timer | null = null;
  for (const timer of timers.values()) {
    if (timer.due > limit) continue;
    if (next == null || timer.due < next.due) next = timer;
  }
  return next;
}

export function stepClock(milliseconds: number): void {
  pauseClock();
  const target = state.virtualNow + Math.max(milliseconds, 0);
  for (let next = nextDue(target); next != null; next = nextDue(target)) {
    state.virtualNow = Math.max(state.virtualNow, next.due);
    expire(next.id);
  }
  state.virtualNow = target;
}

export function setClock(time: number): void {
  pauseClock();
  state.virtualNow = time;
}

export function clockStatus(): ClockStatus {
  return { mode: state.isVirtual ? "virtual" : "real", now: clockNow() };
}

export function installClock(): void {
  Object.assign(globalThis, {
    setTimeout: ((
      callback: unknown,
      delay?: unknown,
      ...args: Array<unknown>
    ) => schedule(callback, delay, args, false)) as typeof setTimeout,
    setInterval: ((
      callback: unknown,
      delay?: unknown,
      ...args: Array<unknown>
    ) => schedule(callback, delay, args, true)) as typeof setInterval,
    clearTimeout: cancel,
    clearInterval: cancel,
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancel,
    Date: new Proxy(RealDate, {
      construct: (target, args): object =>
        Reflect.construct(
          target,
          args.length === 0 ? [clockNow()] : args,
        ) as object,
      get: (target, key): unknown =>
        key === "now" ? clockNow : Reflect.get(target, key),
    }),
  });
  performance.now = clockPerformanceNow;
}
