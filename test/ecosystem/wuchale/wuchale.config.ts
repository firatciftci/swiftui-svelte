import { adapter as svelte } from "@wuchale/svelte";
import { defineConfig } from "wuchale";

export default defineConfig({
  locales: ["en", "es"],
  localesDir: "locales",
  adapters: { main: svelte({ files: ["*.svelte"] }) },
});
