import { svelteNativePreprocess } from "@sveltenative/swiftui/preprocess";

export default {
  preprocess: [svelteNativePreprocess()],
  compilerOptions: {
    runes: true,
    experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
  },
};
