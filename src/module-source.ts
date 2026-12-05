import {
  ssrDynamicImportKey,
  ssrExportAllKey,
  ssrExportNameKey,
  ssrImportKey,
  ssrImportMetaKey,
  ssrModuleExportsKey,
  ssrRolldownRuntimeKey,
} from "vite/module-runner";

export const moduleParameters = [
  ssrModuleExportsKey,
  ssrImportMetaKey,
  ssrImportKey,
  ssrDynamicImportKey,
  ssrExportAllKey,
  ssrExportNameKey,
  ssrRolldownRuntimeKey,
] as const;

export function moduleSource(code: string): string {
  return `(async function anonymous(${moduleParameters.join(",")}\n) {\n"use strict";\n${code}\n})`;
}
