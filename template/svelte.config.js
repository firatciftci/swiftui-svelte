import { swiftuiPreprocess } from "@sveltenative/swiftui/preprocess";

export default {
  preprocess: [swiftuiPreprocess()],
  compilerOptions: {
    experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
  },
};
