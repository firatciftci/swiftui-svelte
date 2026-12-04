import type { Data, Navigation, NavigationTarget, Page } from "./types.ts";
import { nativeModule } from "../native.ts";
import { currentRouter, updates } from "./client.svelte.ts";

const home = new URL("http://localhost/");

export const page: Page = {
  get url() {
    return currentRouter().top?.url ?? home;
  },
  get params() {
    return currentRouter().top?.params ?? {};
  },
  get route() {
    return { id: currentRouter().top?.route?.id ?? null };
  },
  get status() {
    return currentRouter().top?.view.status ?? 200;
  },
  get error() {
    return currentRouter().top?.view.error ?? null;
  },
  get data(): Data {
    return merged();
  },
  get form(): unknown {
    return currentRouter().top?.form ?? null;
  },
  get state(): Data {
    return currentRouter().top?.state ?? {};
  },
};

function merged(): Data {
  const router = currentRouter();
  const data: Data = { ...router.rootData };
  const steps = router.top?.view.steps ?? [];
  for (const step of steps) Object.assign(data, step);
  return data;
}

export const navigating: {
  readonly from: NavigationTarget | null;
  readonly to: NavigationTarget | null;
  readonly type: Navigation["type"] | null;
  readonly willUnload: boolean;
  readonly complete: Promise<void> | null;
} = {
  get from() {
    return currentRouter().navigating?.from ?? null;
  },
  get to() {
    return currentRouter().navigating?.to ?? null;
  },
  get type() {
    return currentRouter().navigating?.type ?? null;
  },
  get willUnload() {
    return currentRouter().navigating?.willUnload ?? false;
  },
  get complete() {
    return currentRouter().navigating?.complete ?? null;
  },
};

export const updated: {
  readonly current: boolean;
  check: () => Promise<boolean>;
} = {
  get current() {
    return updates.current;
  },
  async check() {
    if ((await nativeModule("bundle").isUpdated?.()) === true)
      updates.current = true;
    return updates.current;
  },
};
