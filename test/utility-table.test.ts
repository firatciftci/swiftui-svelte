import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { describe, expect, it } from "vitest";
import type { State } from "../src/tailwind/runtime.ts";
import { buildClassTable } from "../src/tailwind/build.ts";
import { resolveClasses } from "../src/tailwind/runtime.ts";

function withoutLayout(
  attrs: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== "boxstyle"),
  );
}

const base: State = {
  dark: false,
  width: 390,
  height: 844,
  reduceMotion: false,
  rtl: false,
  disabled: false,
  platform: "ios",
  idiom: "phone",
  increaseContrast: false,
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  pixelRatio: 3,
  fontScale: 1,
  containers: {},
};

function edges(value: number): Record<string, number> {
  return { top: value, leading: value, bottom: value, trailing: value };
}

type Row = {
  finding: string;
  tag: string;
  classes: string;
  attrs: Record<string, unknown>;
  warns?: Array<string>;
  source?: string;
  state?: Partial<State>;
};

const rows: Array<Row> = [
  {
    finding: "touch-action",
    tag: "sn:column",
    classes: "touch-none",
    attrs: { touchaction: "none" },
  },
  {
    finding: "touch-action",
    tag: "sn:column",
    classes: "touch-pan-x",
    attrs: { touchaction: "pan-x" },
  },
  {
    finding: "touch-action",
    tag: "sn:column",
    classes: "touch-pan-y",
    attrs: { touchaction: "pan-y" },
  },
  {
    finding: "QA-1",
    tag: "button",
    classes: "px-4 has-[>svg]:px-3",
    attrs: { padding: { leading: 16, trailing: 16 } },
    warns: ["has-[>svg]:px-3"],
  },
  {
    finding: "QA-1",
    tag: "button",
    classes: "[&_svg]:pointer-events-none",
    attrs: {},
    warns: ["[&_svg]:pointer-events-none"],
  },
  {
    finding: "QA-1",
    tag: "sn:column",
    classes: "peer-checked:bg-red-500 data-[state=open]:p-2 first:p-2 odd:p-2",
    attrs: {},
    warns: [
      "peer-checked:bg-red-500",
      "data-[state=open]:p-2",
      "first:p-2",
      "odd:p-2",
    ],
  },
  {
    finding: "QA-2",
    tag: "p",
    classes: "font-bold",
    attrs: { weight: "bold" },
    source: `<p class="text-emerald-500 {isChecked ? 'font-bold' : ''}">x</p>`,
  },
  {
    finding: "QA-2",
    tag: "p",
    classes: "text-teal-500",
    attrs: { color: "#00bba7" },
    source: `<p class="{color === 'red' ? 'text-orange-500' : 'text-teal-500'}">x</p>`,
  },
  {
    finding: "QA-3",
    tag: "sn:column",
    classes: "hover:bg-amber-500 active:scale-95",
    attrs: { hovered: { background: "#fe9a00" }, pressed: { scale: 0.95 } },
  },
  {
    finding: "QA-4",
    tag: "sn:column",
    classes: "aspect-video",
    attrs: { aspectratio: 16 / 9 },
  },
  {
    finding: "QA-5",
    tag: "p",
    classes: "line-clamp-2",
    attrs: { clipped: true, lines: 2 },
  },
  {
    finding: "QA-6",
    tag: "p",
    classes: "tabular-nums",
    attrs: { monospaceddigit: true },
  },
  {
    finding: "QA-7",
    tag: "p",
    classes: "text-[length:var(--missing)] p-4",
    attrs: { padding: edges(16) },
    warns: ["text-[length:var(--missing)]"],
  },
  {
    finding: "QA-8",
    tag: "p",
    classes: "text-4xl tracking-tight",
    attrs: { size: 36, linebox: 40, tracking: -0.9 },
  },
  {
    finding: "QA-8",
    tag: "p",
    classes: "text-xs p-[1em]",
    attrs: { padding: edges(12), size: 12, linebox: 16 },
  },
  {
    finding: "QA-9",
    tag: "sn:column",
    classes: "grayscale saturate-150 hue-rotate-90",
    attrs: { grayscale: 1, huerotation: 90, saturation: 1.5 },
  },
  {
    finding: "QA-9",
    tag: "sn:column",
    classes: "backdrop-blur-md",
    attrs: { background: "regularMaterial" },
  },
  {
    finding: "QA-10",
    tag: "p",
    classes: "uppercase",
    attrs: { textcase: "uppercase" },
  },
  {
    finding: "QA-11",
    tag: "sn:column",
    classes: "transition ease-out hover:bg-red-500",
    attrs: {
      hovered: {
        background: "#fb2c36",
        animation: {
          type: "timingCurve",
          curve: [0, 0, 0.2, 1],
          duration: 150,
        },
      },
    },
  },
  {
    finding: "QA-12",
    tag: "sn:column",
    classes: "shadow-md",
    attrs: {
      boxshadow: [
        { color: "#0000001a", y: 4, blur: 6, spread: -1 },
        { color: "#0000001a", y: 2, blur: 4, spread: -2 },
      ],
    },
  },
  {
    finding: "QA-12",
    tag: "sn:column",
    classes: "shadow-lg/20",
    attrs: {
      boxshadow: [
        { color: "#00000033", y: 10, blur: 15, spread: -3 },
        { color: "#00000033", y: 4, blur: 6, spread: -4 },
      ],
    },
  },
  {
    finding: "QA-13",
    tag: "p",
    classes: "bg-red-500",
    attrs: { background: "#fb2c36" },
    source: `<script>const variant = "x";</script>\n<p class={cn("p-2", variant === "x" && "bg-red-500")}>x</p>`,
  },
  {
    finding: "QA-14",
    tag: "sn:column",
    classes: "outline-2 scroll-smooth isolate cursor-pointer",
    attrs: {},
  },
  {
    finding: "QA-17",
    tag: "sn:column",
    classes: "2xl:p-4",
    attrs: { padding: edges(16) },
    state: { width: 1600 },
  },
  {
    finding: "QA-17",
    tag: "button",
    classes: "group-hover/item:p-2 enabled:opacity-50",
    attrs: { hovered: { padding: edges(8) }, opacity: 0.5 },
  },
  {
    finding: "QA-17",
    tag: "button",
    classes: "not-hover:p-2 not-active:p-3",
    attrs: {},
    warns: ["not-hover:p-2", "not-active:p-3"],
  },
  {
    finding: "M7.7",
    tag: "sn:column",
    classes: "rounded-full",
    attrs: { radius: 33_554_428 },
  },
  {
    finding: "M7.7",
    tag: "sn:column",
    classes: "hidden md:block",
    attrs: { removed: true },
  },
  {
    finding: "M7.7",
    tag: "sn:column",
    classes: "hidden md:block",
    attrs: {},
    state: { width: 800 },
  },
  {
    finding: "M7.7",
    tag: "sn:column",
    classes: "hidden md:flex",
    attrs: {},
    state: { width: 800 },
  },
  {
    finding: "M7.7",
    tag: "p",
    classes: "hidden invisible md:visible md:block",
    attrs: {},
    state: { width: 800 },
  },
  {
    finding: "D52",
    tag: "div",
    classes: "mask-b-from-50%",
    attrs: {
      mask: [
        {
          linear: [
            { color: "#000000", location: 0.5 },
            { color: "#00000000", location: 1 },
          ],
          angle: 180,
        },
      ],
    },
  },
  {
    finding: "D52",
    tag: "div",
    classes: "mask-x-from-90% mask-t-to-20",
    attrs: {
      mask: [
        {
          linear: [
            { color: "#000000", location: 0 },
            { color: "#00000000", offset: 80 },
          ],
          angle: 0,
        },
        {
          linear: [
            { color: "#000000", location: 0.9 },
            { color: "#00000000", location: 1 },
          ],
          angle: 90,
        },
        {
          linear: [
            { color: "#000000", location: 0.9 },
            { color: "#00000000", location: 1 },
          ],
          angle: 270,
        },
      ],
    },
  },
  {
    finding: "D52",
    tag: "img",
    classes: "mask-linear-45 mask-linear-from-20% mask-linear-to-black",
    source: `<img class="mask-linear-45 mask-linear-from-20% mask-linear-to-black" alt="" />`,
    attrs: {
      mask: [
        {
          linear: [
            { color: "#000000", location: 0.2 },
            { color: "#000000", location: 1 },
          ],
          angle: 45,
        },
      ],
    },
  },
  {
    finding: "D52",
    tag: "div",
    classes: "mask-radial-from-60% mask-circle mask-radial-at-top-left",
    attrs: {
      mask: [
        {
          radial: [
            { color: "#000000", location: 0.6 },
            { color: "#00000000", location: 1 },
          ],
          shape: "circle",
          center: [0, 0],
        },
      ],
    },
  },
  {
    finding: "D52",
    tag: "div",
    classes: "mask-b-from-50% mask-none mask-[url(/a.svg)]",
    attrs: {},
    warns: ["mask-[url(/a.svg)]"],
  },
  {
    finding: "D52",
    tag: "div",
    classes: "absolute inset-0 [position-anchor:--pin]",
    attrs: { positionanchor: "pin" },
  },
  {
    finding: "D52",
    tag: "img",
    classes: "[anchor-name:--pin]",
    attrs: { anchorname: "pin" },
    source: '<img class="[anchor-name:--pin]" />',
  },
];

function markup(row: Row): string {
  return row.source ?? `<${row.tag} class="${row.classes}"></${row.tag}>`;
}

function warnedClasses(warnings: Array<string>, row: Row): Array<string> {
  const quoted = Array.from(
    markup(row).matchAll(/"([^"]+)"/g),
    ([, word = ""]) => word,
  );
  const tokens = new Set([...row.classes.split(" "), ...quoted]);
  const warned = new Set<string>();
  for (const warning of warnings) {
    const name = /"([^"]+)"/.exec(warning)?.[1];
    if (name != null && tokens.has(name)) warned.add(name);
  }
  return [...warned];
}

describe("tailwind utilities from the QA probes", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "sveltenative-utility-table-"));
  writeFileSync(path.join(dir, "app.css"), '@import "tailwindcss";\n');
  writeFileSync(
    path.join(dir, "Utilities.svelte"),
    rows.map((row) => markup(row)).join("\n"),
  );
  const { table, warnings } = await buildClassTable({
    root: process.cwd(),
    css: path.join(dir, "app.css"),
    sources: [dir],
    fonts: {},
  });

  it.each(rows)("$finding: $classes on $tag", (row) => {
    const state = { ...base, ...row.state };
    expect(
      withoutLayout(resolveClasses(table, row.tag, row.classes, state).attrs),
    ).toEqual(row.attrs);
    expect(warnedClasses(warnings, row)).toEqual(row.warns ?? []);
  });
});
