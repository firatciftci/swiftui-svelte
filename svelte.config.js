import process from "node:process";
import { svelteNativePreprocess } from "./src/preprocess.ts";

export default process.env.SVELTENATIVE_TARGET === "web"
  ? {}
  : {
      preprocess: [svelteNativePreprocess()],
      compilerOptions: {
        experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
      },
    };
