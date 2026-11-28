import type { KnipConfig } from "knip";

const config: KnipConfig = {
  entry: [
    "example/src/main.ts",
    "src/create.ts",
    "src/superforms/SuperDebug.svelte",
    "test/native.ts",
    "test/web/native.ts",
    "test/size/main.ts",
    "test/jsc/main.ts",
    "test/element-types.ts",
    "example/src/routes/**/*.{svelte,ts}",
    "test/router/src/**/*.{svelte,ts}",
    "test/hmr/src/**/*.{svelte,ts}",
  ],
  ignoreDependencies: ["typescript-eslint"],
  ignoreBinaries: ["swiftlint", "xcodegen"],
  ignoreUnresolved: [/^\$app\//, /\$types$/],
  ignoreFiles: [
    "template/**",
    "changelogithub.config.ts",
    "Tests/SvelteSwiftUITests/Fixtures/**",
    "example/src/app.css",
    "test/jsc/app.css",
    "test/hmr/src/app.css",
    "test/hmr/packages/**",
  ],
  ignoreIssues: {
    ".github/**/*.yml": ["binaries"],
    "tsconfig.json": ["unlisted"],
    "test/hmr/src/App.svelte": ["unlisted"],
  },
};

export default config;
