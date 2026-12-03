import { environment, observeEnvironment } from "../web/environment.ts";
import { syncEnvironment } from "./environment.ts";

export { matchURL, routePath } from "../match-url.ts";
export { restorable } from "../restore.svelte.ts";

type Phase = "active" | "inactive" | "background";
type Unsubscribe = () => void;

const phases = new Map<Phase, Set<() => void>>([
  ["active", new Set()],
  ["inactive", new Set()],
  ["background", new Set()],
]);
const live = { isObserving: false };

function subscribe(phase: Phase, listener: () => void): Unsubscribe {
  if (typeof window !== "undefined" && !live.isObserving) {
    live.isObserving = true;
    syncEnvironment();
    observeEnvironment((previous) => {
      if (previous.scenePhase === environment.scenePhase) return;
      const callbacks = phases.get(environment.scenePhase) ?? [];
      for (const callback of callbacks) callback();
    });
  }
  const listeners = phases.get(phase);
  listeners?.add(listener);
  return () => void listeners?.delete(listener);
}

export function onActive(listener: () => void): Unsubscribe {
  return subscribe("active", listener);
}

export function onInactive(listener: () => void): Unsubscribe {
  return subscribe("inactive", listener);
}

export function onBackground(listener: () => void): Unsubscribe {
  return subscribe("background", listener);
}

function ignore(): void {}

export function announce(
  _message: string,
  _options: { priority?: "low" | "default" | "high" } = {},
): void {}

export function onMemoryWarning(_listener: () => void): Unsubscribe {
  return ignore;
}

export function onOpenURL(_listener: (url: URL) => void): Unsubscribe {
  return ignore;
}
