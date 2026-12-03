import { writeFileSync } from "node:fs";
import process from "node:process";
import { buildLayoutFramework } from "./layout-build.ts";
import {
  LAYOUT_FRAMEWORK,
  LAYOUT_MANIFEST,
  layoutManifest,
} from "./layout-hash.ts";

buildLayoutFramework(LAYOUT_FRAMEWORK);
writeFileSync(LAYOUT_MANIFEST, layoutManifest());
process.stdout.write(`Built ${LAYOUT_FRAMEWORK}\n`);
