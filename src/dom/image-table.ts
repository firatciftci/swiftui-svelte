import type { Dirent } from "node:fs";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { assetScheme, shownSource } from "./image-source.ts";

type ImageFile = readonly [file: string, density: number];

export type ImageTable = {
  images: ReadonlyMap<string, ReadonlyArray<ImageFile>>;
  undrawable: ReadonlyMap<string, string>;
  catalogs: ReadonlyArray<string>;
};

export type ImagesOptions = {
  catalogs?: Array<string>;
  resources?: Array<string>;
};

type CatalogImage = {
  filename?: unknown;
  idiom?: unknown;
  scale?: unknown;
  appearances?: unknown;
};

const drawable = new Set([
  ".apng",
  ".avif",
  ".bmp",
  ".gif",
  ".ico",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  ".webp",
]);
const skippedFolders = new Set([
  "build",
  "DerivedData",
  "Pods",
  "node_modules",
]);
const projectFolder = /\.(?:xcodeproj|xcworkspace|xcframework)$/;
const idioms = ["universal", "iphone"];

function entriesOf(folder: string): Array<Dirent> {
  try {
    return readdirSync(folder, { withFileTypes: true }).toSorted((a, b) =>
      a.name.localeCompare(b.name),
    );
  } catch {
    return [];
  }
}

function contentsOf(folder: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(
      readFileSync(path.join(folder, "Contents.json"), "utf8"),
    );
    return typeof parsed === "object" && parsed != null
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function findCatalogs(folder: string): Array<string> {
  const found: Array<string> = [];
  for (const entry of entriesOf(folder)) {
    if (
      !entry.isDirectory() ||
      entry.name.startsWith(".") ||
      skippedFolders.has(entry.name) ||
      projectFolder.test(entry.name)
    )
      continue;
    const child = path.join(folder, entry.name);
    if (entry.name.endsWith(".xcassets")) found.push(child);
    else found.push(...findCatalogs(child));
  }
  return found;
}

function densityOf(scale: unknown): number {
  const density =
    typeof scale === "string" ? Number(scale.replace(/x$/, "")) : NaN;
  return Number.isFinite(density) && density > 0 ? density : 1;
}

function catalogImagesOf(folder: string): Array<CatalogImage> {
  const { images } = contentsOf(folder);
  if (!Array.isArray(images)) return [];
  const found: Array<CatalogImage> = [];
  for (const image of images) {
    if (typeof image === "object" && image != null)
      found.push(image as CatalogImage);
  }
  return found;
}

function setFiles(folder: string): {
  files: Array<ImageFile>;
  skipped: Array<string>;
} {
  const candidates = catalogImagesOf(folder).filter(
    (image) =>
      typeof image.filename === "string" &&
      !(Array.isArray(image.appearances) && image.appearances.length > 0),
  );
  const idiom =
    idioms.find((name) => candidates.some((image) => image.idiom === name)) ??
    candidates[0]?.idiom;
  const byDensity = new Map<number, string>();
  const skipped: Array<string> = [];
  for (const image of candidates) {
    if (image.idiom !== idiom || typeof image.filename !== "string") continue;
    const name = path.basename(image.filename);
    const extension = path.extname(name).toLowerCase();
    if (!drawable.has(extension)) {
      skipped.push(extension.slice(1));
      continue;
    }
    const density = densityOf(image.scale);
    if (!byDensity.has(density))
      byDensity.set(density, path.join(folder, name));
  }
  const files = [...byDensity]
    .map(([density, file]): ImageFile => [file, density])
    .toSorted((a, b) => a[1] - b[1]);
  return { files, skipped };
}

type Catalog = {
  images: Map<string, ReadonlyArray<ImageFile>>;
  undrawable: Map<string, string>;
};

function addImageSet(folder: string, name: string, catalog: Catalog): void {
  if (catalog.images.has(name) || catalog.undrawable.has(name)) return;
  const { files, skipped } = setFiles(folder);
  if (files.length > 0) catalog.images.set(name, files);
  else if (skipped.length > 0)
    catalog.undrawable.set(name, [...new Set(skipped)].join(", "));
}

function isNamespace(folder: string): boolean {
  const { properties } = contentsOf(folder);
  return (
    typeof properties === "object" &&
    properties != null &&
    "provides-namespace" in properties &&
    properties["provides-namespace"] === true
  );
}

function addCatalog(folder: string, prefix: string, catalog: Catalog): void {
  for (const entry of entriesOf(folder)) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const child = path.join(folder, entry.name);
    const extension = path.extname(entry.name);
    if (extension === ".imageset")
      addImageSet(
        child,
        `${assetScheme}${prefix}${path.basename(entry.name, extension)}`,
        catalog,
      );
    else if (extension === "")
      addCatalog(
        child,
        isNamespace(child) ? `${prefix}${entry.name}/` : prefix,
        catalog,
      );
  }
}

function bundleDensity(file: string): number {
  const name = path.basename(file, path.extname(file));
  for (const scale of [3, 2])
    if (name.endsWith(`@${String(scale)}x`)) return scale;
  return 1;
}

function addResources(
  folder: string,
  images: Map<string, ReadonlyArray<ImageFile>>,
): void {
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    const file = path.join(entry.parentPath, entry.name);
    const relative = path.relative(folder, file).split(path.sep);
    if (
      !entry.isFile() ||
      relative.some((part) => part.startsWith(".")) ||
      !drawable.has(path.extname(entry.name).toLowerCase())
    )
      continue;
    const key = relative.join("/");
    if (!images.has(key)) images.set(key, [[file, bundleDensity(file)]]);
  }
}

export function imageFolders(
  app: string,
  options: ImagesOptions = {},
): { catalogs: Array<string>; resources: Array<string> } {
  return {
    catalogs:
      options.catalogs?.map((folder) => path.resolve(app, folder)) ??
      findCatalogs(path.join(app, "ios")),
    resources: (options.resources ?? []).map((folder) =>
      path.resolve(app, folder),
    ),
  };
}

function requireFolders(
  app: string,
  folders: Array<string>,
  option: keyof ImagesOptions,
): void {
  for (const folder of folders) {
    if (statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true)
      throw new Error(
        `svelteNativeWeb(): images.${option} names ${path.relative(app, folder)}, which isn't a folder.`,
      );
  }
}

export function readImages(
  app: string,
  options: ImagesOptions = {},
): ImageTable {
  const { catalogs, resources } = imageFolders(app, options);
  if (options.catalogs != null) requireFolders(app, catalogs, "catalogs");
  requireFolders(app, resources, "resources");
  const images = new Map<string, ReadonlyArray<ImageFile>>();
  const undrawable = new Map<string, string>();
  for (const catalog of catalogs)
    addCatalog(catalog, "", { images, undrawable });
  for (const folder of resources) addResources(folder, images);
  return {
    images,
    undrawable,
    catalogs: catalogs.map((catalog) =>
      path.relative(app, catalog).split(path.sep).join("/"),
    ),
  };
}

export const emptyImages: ImageTable = {
  images: new Map(),
  undrawable: new Map(),
  catalogs: [],
};

export function imagesModule(table: ImageTable): string {
  const imports: Array<string> = [];
  const entries: Array<string> = [];
  for (const [key, files] of table.images) {
    const parts = files.map(([file, density]) => {
      const local = `image${String(imports.length)}`;
      const url = `${file.split(path.sep).join("/")}?no-inline`;
      imports.push(`import ${local} from ${JSON.stringify(url)};`);
      return `[${local}, ${String(density)}]`;
    });
    entries.push(`[${JSON.stringify(key)}, [${parts.join(", ")}]]`);
  }
  return `${imports.join("\n")}\nexport default new Map([${entries.join(", ")}]);\n`;
}

export function assetProblem(table: ImageTable, source: string): string | null {
  if (!source.startsWith(assetScheme) || table.images.has(source)) return null;
  const shown = shownSource(source);
  const formats = table.undrawable.get(source);
  if (formats != null)
    return `${shown} has only ${formats} images, which browsers can't draw. Add a PNG, JPEG, or SVG version to the image set.`;
  if (table.catalogs.length === 0)
    return `${shown} names an asset catalog image, but the web build found no asset catalog under ios/. Name the catalog's folder in svelteNativeWeb({ images: { catalogs } }).`;
  return `${shown} isn't an image set in ${table.catalogs.join(", ")}. Add the image set to the asset catalog, or name the catalog's folder in svelteNativeWeb({ images: { catalogs } }).`;
}
