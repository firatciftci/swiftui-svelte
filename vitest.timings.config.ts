import { defineConfig } from "vitest/config";
import base from "./vitest.config.ts";

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["test/timings/*.spec.ts"],
    typecheck: { enabled: false },
  },
});
