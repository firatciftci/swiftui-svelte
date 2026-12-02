import path from "node:path";
import process from "node:process";
import { syncNativeTypes } from "../src/native-types.ts";
import { syncRoutes } from "../src/routes.ts";

const root = process.cwd();
for (const source of ["example/src", "test/router/src", "test/dom/src"]) {
  syncRoutes(root, path.resolve(source));
}
const warnings = syncNativeTypes(root, [path.resolve("example/ios")]);
for (const warning of warnings) console.warn(warning);
