import type { PageLoadEvent } from "@sveltenative/core/kit";
import { run } from "../../../loads.ts";

export function load({ params, depends }: PageLoadEvent<{ n: string }>): {
  n: number;
  runs: number;
  where: string;
} {
  depends("app:loads");
  return {
    n: Number(params.n),
    runs: run(params.n),
    where: typeof window === "undefined" ? "server" : "browser",
  };
}
