import type { KnipConfig } from "knip";

const config: KnipConfig = {
  workspaces: {
    ".": {
      entry: [
        "example/src/main.ts",
        "src/superforms/SuperDebug.svelte",
        "src/test-setup.ts",
        "test/native.ts",
        "test/web/native.ts",
        "test/ecosystem/native.ts",
        "test/ecosystem/wuchale/wuchale.config.ts",
        "test/size/main.ts",
        "test/jsc/main.ts",
        "test/types.test-d.ts",
        "test/timings/js.spec.ts",
        "vitest.timings.config.ts",
        "test/form-types.ts",
        "test/route-types.ts",
        "example/src/routes/**/*.{svelte,ts}",
        "test/router/src/**/*.{svelte,ts}",
        "test/hmr/src/**/*.{svelte,ts}",
        "test/mapped/**/*.{svelte,ts}",
        "test/markup/*.svelte",
        "bench/apps/*/main.ts",
        "bench/apps/svelte.config.js",
        "bench/vite.config.ts",
      ],
      ignore: [
        "example/src/paraglide/**",
        "test/ecosystem/wuchale/locales/**",
        "template/**",
      ],
      ignoreDependencies: [
        "typescript-eslint",
        "@sveltejs/mcp",
        "daisyui",
        "@skeletonlabs/skeleton",
        "svelte-language-server",
      ],
      ignoreBinaries: [
        "sandbox-exec",
        "swiftlint",
        "xcodegen",
        "ffmpeg",
        "img2webp",
      ],
      ignoreUnresolved: [/^\$app\//, /\$types$/],
      ignoreFiles: [
        "changelogithub.config.ts",
        "Tests/SvelteNativeTests/Fixtures/**",
        "test/web/wpt/**",
        "example/src/app.css",
        "test/jsc/app.css",
        "test/hmr/src/app.css",
        "test/shadcn/**",
        "test/daisyui/**",
        "test/skeleton/**",
        "test/hmr/packages/**",
      ],
    },
    "packages/cli": {},
    "packages/charts": {},
    "packages/sv": {},
  },
  ignoreIssues: {
    ".github/**/*.yml": ["binaries"],
    "tsconfig.json": ["unlisted"],
    "test/hmr/src/App.svelte": ["unlisted"],
  },
};

export default config;
