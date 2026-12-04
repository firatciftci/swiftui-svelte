import type { HistoryEntry } from "./types.ts";
import { currentRouter } from "./client.svelte.ts";

function entries(): Array<HistoryEntry> {
  const router = currentRouter();
  const open =
    router.modal == null ? router.stack : [...router.stack, router.modal];
  return open.map((entry) => ({
    url: entry.url,
    params: entry.params,
    route: { id: entry.route?.id ?? null },
    title: entry.screen.title,
  }));
}

export const history: {
  readonly entries: Array<HistoryEntry>;
  readonly previous: HistoryEntry | null;
} = {
  get entries() {
    return entries();
  },
  get previous() {
    return entries().at(-2) ?? null;
  },
};
