import { redirect } from "@sveltenative/swiftui/kit";
import { moving } from "../../../moving.ts";

let runs = 0;

export const load = async ({
  depends,
}: {
  depends: (...keys: Array<string>) => void;
}): Promise<{ run: number }> => {
  depends("app:moving");
  runs += 1;
  const run = runs;
  const delay = moving.delays.shift() ?? 0;
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  if (moving.redirectTo != null && run > 1) redirect(307, moving.redirectTo);
  return { run };
};
