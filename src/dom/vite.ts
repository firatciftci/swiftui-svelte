import type { Plugin } from "vite";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { compile } from "tailwindcss";

const ID = "virtual:sveltenative/web.css";
const RESOLVED = `\0${ID}`;
const SOURCE = /\.(?:svelte|ts|js|html|md)$/;

function sourceFiles(folder: string): Array<string> {
  const files: Array<string> = [];
  for (const name of readdirSync(folder)) {
    const file = path.join(folder, name);
    if (statSync(file).isDirectory()) files.push(...sourceFiles(file));
    else if (SOURCE.test(name)) files.push(file);
  }
  return files;
}

function sibling(name: string): string {
  return path.join(
    import.meta.dirname,
    `${name}${path.extname(import.meta.filename)}`,
  );
}

export function svelteNativeWeb({
  css,
  sources = ["src"],
}: {
  css: string;
  sources?: Array<string>;
}): Array<Plugin> {
  let root = process.cwd();
  const resolver = (): ReturnType<typeof createRequire> =>
    createRequire(path.join(root, "package.json"));
  const resolveStylesheet = (id: string, base: string): string => {
    if (id === "tailwindcss")
      return resolver().resolve("tailwindcss/index.css");
    return id.startsWith(".") ? path.resolve(base, id) : resolver().resolve(id);
  };

  const build = async (): Promise<string> => {
    const cssPath = path.resolve(root, css);
    const compiler = await compile(readFileSync(cssPath, "utf8"), {
      base: path.dirname(cssPath),
      loadStylesheet: async (id, base) => {
        const file = resolveStylesheet(id, base);
        return {
          content: readFileSync(file, "utf8"),
          base: path.dirname(file),
          path: file,
        };
      },
    });
    const candidates = new Set<string>();
    for (const folder of sources) {
      const files = sourceFiles(path.resolve(root, folder));
      for (const file of files) {
        const words = readFileSync(file, "utf8").split(/[\s"'`{}<>=;,()]+/);
        for (const word of words) if (word !== "") candidates.add(word);
      }
    }
    return compiler.build([...candidates]);
  };

  return [
    {
      name: "sveltenative:web",
      config: () => ({
        resolve: {
          alias: [
            { find: /^@sveltenative\/swiftui$/, replacement: sibling("index") },
          ],
        },
      }),
      configResolved(config) {
        root = config.root;
      },
    },
    {
      name: "sveltenative:web-css",
      resolveId: (id) => (id === ID ? RESOLVED : undefined),
      load: async (id) => (id === RESOLVED ? build() : undefined),
      handleHotUpdate({ file, server }) {
        if (!SOURCE.test(file)) return;
        const module = server.moduleGraph.getModuleById(RESOLVED);
        if (module != null) server.moduleGraph.invalidateModule(module);
      },
    },
  ];
}
