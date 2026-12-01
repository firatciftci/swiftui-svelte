import { svelteNativePreprocess } from "./src/preprocess.ts";

export default {
  preprocess: [svelteNativePreprocess()],
  compilerOptions: {
    experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
  },
};
