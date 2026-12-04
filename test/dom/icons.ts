import path from "node:path";
import type { IconsOptions } from "../../src/icons/types.ts";
import { folder, hugeicons, lucide } from "../../src/icons/sets.ts";

export const icons: IconsOptions = {
  sets: [
    lucide(),
    hugeicons(),
    folder(path.join(import.meta.dirname, "src/icons")),
  ],
  default: { web: "lucide" },
  aliases: {
    inbox: { sf: "tray", lucide: "inbox" },
    sort: { sf: "arrow.up.arrow.down", lucide: "arrow-up-down" },
  },
};
