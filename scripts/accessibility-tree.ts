import { execFileSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import {
  libraries,
  modifierGroups,
  sections,
} from "../example/src/catalog/sections.ts";

const [output, ...only] = process.argv.slice(2);
const simulator = process.env.SIMULATOR_UDID;
if (output == null || simulator == null)
  throw new Error(
    "Usage: SIMULATOR_UDID=<udid> pnpm accessibility-tree <output file> [page...]",
  );

const pages =
  only.length > 0
    ? only
    : [
        ...sections.flatMap((section) => section.elements),
        ...libraries,
        ...modifierGroups.map((group) => group.name),
      ];
const project = [
  "-project",
  "example/ios/SvelteHost.xcodeproj",
  "-scheme",
  "SvelteHost",
  "-destination",
  `id=${simulator}`,
  "-derivedDataPath",
  "build/derived",
];
const run = (command: string, args: Array<string>, env = process.env): void => {
  execFileSync(command, args, { stdio: "inherit", env });
};

run("vite", ["build"]);
run("xcodegen", ["generate", "--spec", "example/ios/project.yml"]);
run("xcodebuild", [
  "build-for-testing",
  ...project,
  "CODE_SIGN_IDENTITY=-",
  "CODE_SIGN_STYLE=Manual",
  "DEVELOPMENT_TEAM=",
]);
run(
  "xcodebuild",
  [
    "test-without-building",
    ...project,
    "-only-testing:SvelteHostUITests/AccessibilityTreeUITests",
  ],
  {
    ...process.env,
    TEST_RUNNER_ACCESSIBILITY_TREE_OUTPUT: path.resolve(output),
    TEST_RUNNER_ACCESSIBILITY_TREE_PAGES: pages.join(","),
  },
);
console.warn(
  `Wrote the accessibility tree of ${pages.length} pages to ${output}.`,
);
