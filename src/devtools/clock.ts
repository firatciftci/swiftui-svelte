type ClockMode = "real" | "virtual";

export type ClockStatus = { mode: ClockMode; now: number };

type Timer = {
  id: number;
  callback: (...args: Array<unknown>) => unknown;
  args: Array<unknown>;
  delay: number;
  nesting: number;
  isRepeating: boolean;
  isFrame: boolean;
  due: number;
  native: unknown;
};

const frameInterval = 1000 / 60;
const stepLimit = 10_000;
const nestingLevel = 5;
const nestedDelay = 4;
const microtaskTurns = 32;
const realSetTimeout = setTimeout;
const realClearTimeout = clearTimeout;
const realRequestFrame = requestAnimationFrame;
const realCancelFrame = cancelAnimationFrame;
const RealDate = Date;
const realDateNow = (): number => RealDate.now();
const realPerformanceNow = performance.now.bind(performance);
const timeOrigin = realDateNow() - realPerformanceNow();

const timers = new Map<number, Timer>();
const state = {
  nextID: 1,
  nesting: 0,
  isInstalled: false,
  isVirtual: false,
  virtualNow: 0,
};

function clockNow(): number {
  return state.isVirtual ? state.virtualNow : realDateNow();
}

function clockPerformanceNow(): number {
  return state.isVirtual ? state.virtualNow - timeOrigin : realPerformanceNow();
}

function arm(timer: Timer): void {
  if (timer.isFrame) {
    timer.native = realRequestFrame(() => {
      expire(timer.id);
    });
    return;
  }
  timer.native = realSetTimeout(
    () => {
      expire(timer.id);
    },
    Math.max(timer.due - realDateNow(), 0),
  );
}

function disarm(timer: Timer): void {
  if (timer.native == null) return;
  if (timer.isFrame) realCancelFrame(timer.native as number);
  else realClearTimeout(timer.native as ReturnType<typeof setTimeout>);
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
  const outer = state.nesting;
  state.nesting = timer.nesting;
  try {
    timer.callback(...timer.args);
  } finally {
    state.nesting = outer;
  }
}

function add(
  callback: Timer["callback"],
  delay: number,
  args: Array<unknown>,
  { isRepeating = false, isFrame = false } = {},
): number {
  const id = state.nextID++;
  const nesting = isFrame ? 0 : state.nesting + 1;
  const wait = nesting > nestingLevel ? Math.max(delay, nestedDelay) : delay;
  const timer: Timer = {
    id,
    callback,
    args,
    delay: wait,
    nesting,
    isRepeating,
    isFrame,
    due: clockNow() + wait,
    native: null,
  };
  timers.set(id, timer);
  if (!state.isVirtual) arm(timer);
  return id;
}

function schedule(
  callback: unknown,
  delay: unknown,
  args: Array<unknown>,
  isRepeating: boolean,
): number {
  if (typeof callback !== "function") return 0;
  return add(
    callback as Timer["callback"],
    Math.max(Number(delay) || 0, 0),
    args,
    { isRepeating },
  );
}

function requestFrame(callback: unknown): number {
  if (typeof callback !== "function") return 0;
  const frame = callback as FrameRequestCallback;
  return add(
    () => {
      frame(clockPerformanceNow());
    },
    frameInterval,
    [],
    { isFrame: true },
  );
}

function cancel(id: unknown): void {
  if (typeof id !== "number") return;
  const timer = timers.get(id);
  if (timer == null) return;
  disarm(timer);
  timers.delete(id);
}

function install(): void {
  if (state.isInstalled) return;
  state.isInstalled = true;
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

async function flush(): Promise<void> {
  return new Promise((resolve) => {
    realSetTimeout(resolve, 0);
  });
}

async function drainMicrotasks(): Promise<void> {
  for (let turn = 0; turn < microtaskTurns; turn++) await Promise.resolve();
}

export function pauseClock(): void {
  install();
  if (state.isVirtual) return;
  state.virtualNow = realDateNow();
  for (const timer of timers.values()) disarm(timer);
  state.isVirtual = true;
}

export function resumeClock(): void {
  if (!state.isVirtual) return;
  const current = realDateNow();
  state.isVirtual = false;
  for (const timer of timers.values()) {
    timer.due = current + Math.max(timer.due - state.virtualNow, 0);
    arm(timer);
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

export async function stepClock(milliseconds: number): Promise<number> {
  pauseClock();
  const target = state.virtualNow + Math.max(milliseconds, 0);
  let fired = 0;
  await flush();
  for (let next = nextDue(target); next != null; next = nextDue(target)) {
    if (fired === stepLimit)
      throw new Error(
        `The clock ran ${stepLimit} timers and stopped at ${state.virtualNow}, short of ${target}. Step by less, or clear the timer that keeps firing.`,
      );
    state.virtualNow = Math.max(state.virtualNow, next.due);
    expire(next.id);
    fired += 1;
    await drainMicrotasks();
  }
  state.virtualNow = target;
  await flush();
  return fired;
}

export function setClock(time: number): void {
  pauseClock();
  for (const timer of timers.values()) timer.due += time - state.virtualNow;
  state.virtualNow = time;
}

export function clockStatus(): ClockStatus {
  return { mode: state.isVirtual ? "virtual" : "real", now: clockNow() };
}
