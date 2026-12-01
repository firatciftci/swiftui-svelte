import antfu from "@antfu/eslint-config";
import { svelteNative } from "./src/eslint.ts";

export default antfu({
  type: "lib",
  ignores: [
    "**/*.md",
    "dist/**",
    "build/**",
    ".build/**",
    "example/ios/**",
    "Tests/SvelteNativeTests/Fixtures/**",
    "test/web/wpt/**",
    "test/web/wpt.json",
    "example/src/paraglide/**",
    "test/ecosystem/wuchale/locales/**",
    "example/src/app.css",
    "test/jsc/app.css",
    "test/hmr/src/app.css",
    "test/shadcn/app.css",
    "test/hmr/packages/**",
    "src/tailwind/theme.css",
    "template/**",
    "test/markup/**",
  ],
  stylistic: false,
  markdown: false,
  antislop: true,
  svelte: true,
  typescript: {
    tsconfigPath: "tsconfig.json",
    erasableOnly: true,
    overrides: {
      "ts/array-type": ["error", { default: "generic" }],
      "ts/consistent-indexed-object-style": ["error", "record"],
      "ts/consistent-type-definitions": "off",
      "ts/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "separate-type-imports" },
      ],
      "ts/method-signature-style": "off",
      "ts/no-dynamic-delete": "error",
      "ts/no-explicit-any": "error",
      "ts/no-inferrable-types": "error",
    },
    overridesTypeAware: {
      "ts/non-nullable-type-assertion-style": "error",
      "ts/no-array-delete": "error",
      "ts/no-deprecated": "error",
      "ts/no-duplicate-type-constituents": "error",
      "ts/no-redundant-type-constituents": "error",
      "ts/no-unnecessary-boolean-literal-compare": "error",
      "ts/no-unnecessary-condition": "error",
      "ts/prefer-includes": "warn",
      "ts/prefer-nullish-coalescing": "error",
      "ts/prefer-optional-chain": "warn",
      "ts/prefer-regexp-exec": "error",
      "ts/prefer-string-starts-ends-with": "error",
      "ts/switch-exhaustiveness-check": [
        "warn",
        { considerDefaultExhaustiveForUnions: true },
      ],
      "ts/use-unknown-in-catch-callback-variable": "error",
    },
  },
  unicorn: {
    allRecommended: true,
    overrides: {
      "unicorn/better-regex": "error",
      "unicorn/filename-case": [
        "error",
        {
          cases: { kebabCase: true, pascalCase: true },
          ignore: ["README.md", "LICENSE"],
        },
      ],
      "unicorn/max-nested-calls": "off",
      "unicorn/name-replacements": "off",
      "unicorn/no-break-in-nested-loop": "off",
      "unicorn/no-nested-ternary": "off",
      "unicorn/no-non-function-verb-prefix": "off",
      "unicorn/no-null": "off",
      "unicorn/no-negated-condition": "off",
      "unicorn/no-top-level-side-effects": "off",
      "unicorn/no-thenable": "off",
      "unicorn/number-literal-case": "off",
      "unicorn/prevent-abbreviations": "off",
      "unicorn/prefer-ternary": "off",
      "unicorn/single-line-block-comment-style": "off",
    },
  },
  imports: {
    overrides: {
      "perfectionist/sort-imports": [
        "error",
        {
          tsconfig: {
            rootDir: new URL(".", import.meta.url).pathname.slice(0, -1),
            filename: "tsconfig.json",
          },
          newlinesBetween: 0,
          order: "asc",
          type: "natural",
        },
      ],
    },
  },
  rules: {
    "antfu/no-top-level-await": ["off"],
    "jsonc/sort-keys": "off",
    "node/no-process-env": "error",
    "no-console": ["error", { allow: ["warn"] }],
    "no-restricted-imports": ["error", { patterns: ["..*"] }],
    "pnpm/yaml-enforce-settings": "off",
  },
}).append(
  {
    files: ["example/**", "*.config.ts", "*.config.js"],
    rules: { "ts/explicit-function-return-type": "off" },
  },
  { files: ["example/src/Bench.svelte"], rules: { "no-console": "off" } },
  {
    files: ["test/components/features/Runes.svelte"],
    rules: { "svelte/no-inspect": "off" },
  },
  {
    files: ["test/components/features/Window.svelte"],
    rules: { "svelte/no-at-html-tags": "off" },
  },
  {
    files: [
      "scripts/docs.ts",
      "scripts/ecosystem.ts",
      "scripts/jsc-bench.ts",
      "src/web/index.ts",
      "test/catalog.test.ts",
      "test/jsc/main.ts",
      "test/jsc/run.ts",
      "test/hmr-harness.ts",
      "test/naming.test.ts",
      "test/native-types.test.ts",
      "test/parity.test.ts",
      "test/shadcn.test.ts",
      "test/utility-table.test.ts",
      "test/vite.test.ts",
    ],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["test/jsc/run.ts", "src/create.ts", "src/ios.ts"],
    rules: { "node/no-process-env": "off" },
  },
  ...svelteNative.map((config) => ({ ...config, files: ["example/src/**"] })),
  {
    files: ["src/native-environment.ts", "src/tailwind/vite.ts", "src/vite.ts"],
    rules: { "unicorn/no-this-outside-of-class": "off" },
  },
  {
    files: [
      "src/hmr.ts",
      "src/host.ts",
      "src/kit/route-slot.ts",
      "src/renderer.ts",
    ],
    rules: { "unicorn/no-global-object-property-assignment": "off" },
  },
  {
    files: ["src/host.ts"],
    rules: { "no-console": "off", "ts/no-unnecessary-condition": "off" },
  },
  {
    files: ["src/elements.ts"],
    rules: {
      "ts/no-namespace": ["error", { allowDeclarations: true }],
      "unicorn/consistent-boolean-name": "off",
      "vars-on-top": "off",
    },
  },
  {
    files: ["test/**"],
    rules: {
      "unicorn/better-dom-traversing": "off",
      "unicorn/no-array-reverse": "off",
      "unicorn/no-top-level-assignment-in-function": "off",
    },
  },
  {
    files: ["src/web/**", "test/web/**"],
    rules: {
      "no-control-regex": "off",
      "sonarjs/cognitive-complexity": "off",
      "unicorn/no-instanceof-builtins": "off",
      "unicorn/prefer-code-point": "off",
      "unicorn/prefer-unicode-code-point-escapes": "off",
      "unicorn/text-encoding-identifier-case": "off",
    },
  },
  { files: ["src/web/events.ts"], rules: { "no-console": "off" } },
  {
    files: ["src/web/indexeddb-keys.ts"],
    rules: { "unicorn/consistent-boolean-name": "off" },
  },
  {
    files: ["test/web/indexeddb.ts", "test/web/filereader.ts"],
    rules: {
      "unicorn/prefer-blob-reading-methods": "off",
      "no-sparse-arrays": "off",
      "unicorn/prefer-add-event-listener": "off",
    },
  },
  {
    files: ["src/globals.d.ts"],
    rules: {
      "no-var": "off",
      "ts/consistent-type-imports": "off",
      "vars-on-top": "off",
    },
  },
  {
    files: [
      "src/kit/**",
      "example/src/routes/**",
      "scripts/sync.ts",
      "test/router.test.ts",
      "test/router/**",
    ],
    rules: { "no-restricted-imports": "off" },
  },
  {
    files: ["src/kit/environment.ts", "test/router/src/params/digits.ts"],
    rules: { "unicorn/consistent-boolean-name": "off" },
  },
  { files: ["test/router.test.ts"], rules: { "ts/no-unsafe-argument": "off" } },
  {
    files: ["src/web/index.ts", "test/web/native.ts"],
    rules: { "unicorn/no-global-object-property-assignment": "off" },
  },
  { files: ["test/web/native.ts"], rules: { "vars-on-top": "off" } },
);
