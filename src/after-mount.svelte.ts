import { untrack } from "svelte";

export function afterMount(run: () => void): void {
  $effect(() => {
    untrack(run);
  });
}
