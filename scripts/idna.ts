import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { runInNewContext } from "node:vm";
import { constants, deflateRawSync } from "node:zlib";
import { toASCII } from "tr46";
import { build } from "vite";

const root = path.resolve(import.meta.dirname, "..");
const entry = "\0idna";
const result = await build({
  configFile: false,
  logLevel: "silent",
  plugins: [
    {
      name: "idna",
      resolveId: (id) => (id === "idna" ? entry : null),
      load: (id) =>
        id === entry
          ? `import { toASCII } from "tr46";
globalThis.domainToASCII = (domain) =>
  toASCII(domain, { checkBidi: true, checkJoiners: true, transitionalProcessing: false });`
          : null,
    },
  ],
  build: {
    write: false,
    minify: true,
    rolldownOptions: { input: "idna", output: { format: "iife" } },
  },
});
const outputs = Array.isArray(result) ? result : [result];
let code = "";
for (const output of outputs) {
  if (!("output" in output)) continue;
  for (const file of output.output)
    if (file.type === "chunk") ({ code } = file);
}
if (code === "") throw new Error("The IDNA bundle came out empty.");
const sandbox: { domainToASCII?: (domain: string) => string | null } = {};
runInNewContext(code, sandbox);
const sample = "B\u{FC}cher.\u{645}\u{62B}\u{627}\u{644}";
if (sandbox.domainToASCII?.(sample) !== toASCII(sample, { checkBidi: true }))
  throw new Error("The IDNA bundle doesn't match tr46.");
const compressed = deflateRawSync(Buffer.from(code), {
  level: constants.Z_BEST_COMPRESSION,
});
writeFileSync(path.join(root, "Sources/SvelteNative/IDNA.bin"), compressed);
process.stdout.write(
  `Wrote IDNA.bin: ${String(code.length)} bytes of JavaScript, ${String(compressed.length)} compressed.\n`,
);
