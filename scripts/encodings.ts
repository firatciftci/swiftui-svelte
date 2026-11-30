import { Buffer } from "node:buffer";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { constants, deflateRawSync } from "node:zlib";

const root = path.resolve(import.meta.dirname, "..");
const spec = "https://encoding.spec.whatwg.org";
const multiByte = ["big5", "euc-kr", "jis0208", "jis0212", "gb18030"];

type Group = {
  heading: string;
  encodings: Array<{ name: string; labels: Array<string> }>;
};

async function download(file: string): Promise<string> {
  const response = await fetch(`${spec}/${file}`);
  if (!response.ok)
    throw new Error(`${file} answered ${String(response.status)}`);
  return response.text();
}

function parse(source: string): Map<number, number> {
  const entries = new Map<number, number>();
  for (const line of source.split("\n")) {
    if (line.startsWith("#") || line.trim() === "") continue;
    const [pointer = "", code = ""] = line.split("\t", 2);
    entries.set(Number(pointer.trim()), Number.parseInt(code, 16));
  }
  return entries;
}

const bytes: Array<number> = [];

function varint(value: number): void {
  let rest = value;
  while (rest >= 0x80) {
    bytes.push((rest % 0x80) | 0x80);
    rest = Math.floor(rest / 0x80);
  }
  bytes.push(rest);
}

function delta(value: number, previous: number): number {
  const change = value - previous;
  return change >= 0 ? change * 2 : -change * 2 - 1;
}

function table(entries: Map<number, number>, count: number): void {
  varint(count);
  let previous = 0;
  for (let pointer = 0; pointer < count; pointer++) {
    const code = entries.get(pointer);
    if (code == null) {
      varint(0);
      continue;
    }
    varint(delta(code, previous) + 1);
    previous = code;
  }
}

const source = await download("encodings.json");
const groups = JSON.parse(source) as Array<Group>;
const singleByte = (
  groups.find(({ heading }) => heading.includes("single-byte"))?.encodings ?? []
)
  .map(({ name }) => name.toLowerCase())
  .filter((name) => name !== "iso-8859-8-i");

for (const name of singleByte)
  table(parse(await download(`index-${name}.txt`)), 128);
for (const name of multiByte) {
  const entries = parse(await download(`index-${name}.txt`));
  table(entries, Math.max(...entries.keys()) + 1);
}
const ranges = parse(await download("index-gb18030-ranges.txt"));
varint(ranges.size);
let previousPointer = 0;
let previousCode = 0;
const sortedRanges = [...ranges].toSorted(([a], [b]) => a - b);
for (const [pointer, code] of sortedRanges) {
  varint(pointer - previousPointer);
  varint(code - previousCode);
  previousPointer = pointer;
  previousCode = code;
}

writeFileSync(
  path.join(root, "Sources/SvelteSwiftUI/TextEncodings.bin"),
  deflateRawSync(Buffer.from(bytes), { level: constants.Z_BEST_COMPRESSION }),
);

const labels: Array<[string, string]> = [];
for (const { encodings } of groups)
  for (const { name, labels: names } of encodings)
    for (const label of names) labels.push([label, name.toLowerCase()]);
labels.sort(([a], [b]) => a.localeCompare(b));

const swift = [
  "nonisolated enum TextEncodingNames {",
  "    static let singleByte: Array<String> = [",
  ...singleByte.map((name) => `        "${name}",`),
  "    ]",
  "",
  "    static let labels: [String: String] = [",
  ...labels.map(([label, name]) => `        "${label}": "${name}",`),
  "    ]",
  "}",
  "",
];
writeFileSync(
  path.join(root, "Sources/SvelteSwiftUI/TextEncodingNames.swift"),
  swift.join("\n"),
);
writeFileSync(path.join(root, "test/web/wpt/encodings.json"), source);
