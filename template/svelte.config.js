import { svelteNativePreprocess } from "@sveltenative/core/preprocess";

export default {
  preprocess: [svelteNativePreprocess()],
  compilerOptions: {
    runes: true,
    experimental: { customRenderer: "@sveltenative/core/renderer" },
  },
};
