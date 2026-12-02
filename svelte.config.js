import process from "node:process";
import { svelteNativePreprocess } from "./src/preprocess.ts";

const native = svelteNativePreprocess();

export default process.env.SVELTENATIVE_TARGET === "web"
  ? {}
  : {
      preprocess: [
        {
          name: native.name,
          markup: (input) =>
            input.filename?.includes("/src/dom/") === true
              ? undefined
              : native.markup?.(input),
        },
      ],
      compilerOptions: {
        experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
      },
    };
