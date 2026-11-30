import { swiftuiPreprocess } from "./src/preprocess.ts";

export default {
  preprocess: [swiftuiPreprocess()],
  compilerOptions: {
    experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
  },
};
