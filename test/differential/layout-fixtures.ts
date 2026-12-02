export type Size = { width: number; height: number };

export type LayoutCategory = "flex" | "grid" | "lowered";

type LayoutChild = { classes: string; content?: Size };

export type LayoutFixture = {
  name: string;
  category: LayoutCategory;
  container: { classes: string; width: number | null; height: number | null };
  children: Array<LayoutChild>;
};

export const LAYOUT_FIXTURES: Array<LayoutFixture> = [
  {
    name: "flex-row-basic",
    category: "flex",
    container: { classes: "flex gap-2 items-start", width: 300, height: 120 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-24 h-12" },
      { classes: "w-10 h-16" },
    ],
  },
  {
    name: "flex-col-basic",
    category: "flex",
    container: {
      classes: "flex flex-col gap-2 items-start",
      width: 200,
      height: 300,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-24 h-12" },
      { classes: "w-10 h-16" },
    ],
  },
  {
    name: "flex-row-reverse",
    category: "flex",
    container: {
      classes: "flex flex-row-reverse gap-2 items-start",
      width: 300,
      height: 100,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-24 h-8" },
      { classes: "w-10 h-8" },
    ],
  },
  {
    name: "flex-col-reverse",
    category: "flex",
    container: {
      classes: "flex flex-col-reverse gap-2 items-start",
      width: 150,
      height: 300,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-24" },
      { classes: "w-16 h-12" },
    ],
  },
  {
    name: "items-center-row",
    category: "flex",
    container: { classes: "flex items-center", width: 300, height: 120 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-24" },
      { classes: "w-16 h-40" },
    ],
  },
  {
    name: "items-end-row",
    category: "flex",
    container: { classes: "flex items-end", width: 300, height: 120 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-24" },
      { classes: "w-16 h-40" },
    ],
  },
  {
    name: "items-stretch-row",
    category: "flex",
    container: { classes: "flex items-stretch", width: 300, height: 120 },
    children: [
      { classes: "w-16" },
      { classes: "w-24 h-8" },
      { classes: "w-10" },
    ],
  },
  {
    name: "items-stretch-col",
    category: "flex",
    container: {
      classes: "flex flex-col items-stretch",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "h-8" },
      { classes: "h-16 w-40" },
      { classes: "h-8" },
    ],
  },
  {
    name: "self-start-stretch-container",
    category: "flex",
    container: { classes: "flex items-stretch", width: 300, height: 120 },
    children: [
      { classes: "w-16 self-start" },
      { classes: "w-16 self-center" },
      { classes: "w-16 self-end" },
    ],
  },
  {
    name: "self-stretch-explicit-height",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 120 },
    children: [
      { classes: "w-16 h-20 self-stretch" },
      { classes: "w-16 self-stretch" },
    ],
  },
  {
    name: "self-align-column",
    category: "flex",
    container: {
      classes: "flex flex-col items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-16 h-8 self-center" },
      { classes: "w-16 h-8 self-end" },
      { classes: "w-16 h-8 self-start" },
    ],
  },
  {
    name: "justify-start-row",
    category: "flex",
    container: { classes: "flex justify-start", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "justify-center-row",
    category: "flex",
    container: { classes: "flex justify-center", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "justify-end-row",
    category: "flex",
    container: { classes: "flex justify-end", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "justify-between-row",
    category: "flex",
    container: { classes: "flex justify-between", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "justify-around-row",
    category: "flex",
    container: { classes: "flex justify-around", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "justify-evenly-row",
    category: "flex",
    container: { classes: "flex justify-evenly", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "justify-end-col",
    category: "flex",
    container: {
      classes: "flex flex-col justify-end items-start",
      width: 200,
      height: 200,
    },
    children: [{ classes: "w-16 h-16" }, { classes: "w-16 h-16" }],
  },
  {
    name: "justify-between-col",
    category: "flex",
    container: {
      classes: "flex flex-col justify-between items-end",
      width: 200,
      height: 200,
    },
    children: [{ classes: "w-16 h-16" }, { classes: "w-16 h-16" }],
  },
  {
    name: "nowrap-shrink",
    category: "flex",
    container: { classes: "flex flex-nowrap", width: 300, height: 60 },
    children: [
      { classes: "w-120 h-20" },
      { classes: "w-120 h-20" },
      { classes: "w-120 h-20" },
    ],
  },
  {
    name: "wrap-row",
    category: "flex",
    container: {
      classes: "flex flex-wrap gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-reverse-row",
    category: "flex",
    container: {
      classes: "flex flex-wrap-reverse gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-col-columns",
    category: "flex",
    container: {
      classes: "flex flex-col flex-wrap items-start gap-2",
      width: 300,
      height: 120,
    },
    children: [
      { classes: "w-20 h-40" },
      { classes: "w-20 h-40" },
      { classes: "w-20 h-40" },
    ],
  },
  {
    name: "wrap-content-start",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-start gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-content-end",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-end gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-content-center",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-center gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-content-between",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-between gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-content-around",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-around gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-content-evenly",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-evenly gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-content-stretch",
    category: "flex",
    container: {
      classes: "flex flex-wrap content-stretch gap-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "wrap-gap-x-gap-y",
    category: "flex",
    container: {
      classes: "flex flex-wrap gap-x-4 gap-y-2 items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
      { classes: "w-80 h-20" },
    ],
  },
  {
    name: "row-gap-column",
    category: "flex",
    container: {
      classes: "flex flex-col gap-y-3 items-start",
      width: 150,
      height: 300,
    },
    children: [
      { classes: "w-40 h-8" },
      { classes: "w-40 h-8" },
      { classes: "w-40 h-8" },
    ],
  },
  {
    name: "grow-flex-1",
    category: "flex",
    container: { classes: "flex gap-2 items-start", width: 300, height: 60 },
    children: [
      { classes: "flex-1 h-8" },
      { classes: "w-20 h-8" },
      { classes: "flex-1 h-8" },
    ],
  },
  {
    name: "grow-2-and-1",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [
      { classes: "grow-2 h-8" },
      { classes: "grow h-8" },
      { classes: "grow-0 w-20 h-8" },
    ],
  },
  {
    name: "flex-auto-and-none",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [
      { classes: "flex-auto w-20 h-8" },
      { classes: "flex-none w-20 h-8" },
      { classes: "flex-auto h-8" },
    ],
  },
  {
    name: "shrink-0-vs-default",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [{ classes: "w-120 h-8 shrink-0" }, { classes: "w-120 h-8" }],
  },
  {
    name: "shrink-2-vs-1",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [
      { classes: "w-120 h-8 shrink-2" },
      { classes: "w-120 h-8 shrink" },
    ],
  },
  {
    name: "shrink-min-content",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [
      { classes: "w-160 h-8", content: { width: 120, height: 8 } },
      { classes: "w-160 h-8", content: { width: 80, height: 8 } },
    ],
  },
  {
    name: "min-w-0-unlocks-shrink",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [
      { classes: "w-160 h-8 min-w-0", content: { width: 120, height: 8 } },
      { classes: "w-160 h-8 min-w-0", content: { width: 80, height: 8 } },
    ],
  },
  {
    name: "basis-px",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [
      { classes: "basis-32 h-8" },
      { classes: "basis-20 h-8" },
      { classes: "basis-auto w-40 h-8" },
    ],
  },
  {
    name: "basis-percent",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [{ classes: "basis-1/2 h-8" }, { classes: "basis-1/4 h-8" }],
  },
  {
    name: "flex-1-basis-zero",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [
      { classes: "flex-1 basis-0 h-8" },
      { classes: "flex-1 basis-0 h-8" },
      { classes: "w-20 h-8" },
    ],
  },
  {
    name: "order-first-last",
    category: "flex",
    container: { classes: "flex gap-2 items-start", width: 300, height: 60 },
    children: [
      { classes: "order-last w-16 h-8" },
      { classes: "w-24 h-8" },
      { classes: "order-first w-10 h-8" },
    ],
  },
  {
    name: "order-numbers-negative",
    category: "flex",
    container: { classes: "flex gap-2 items-start", width: 300, height: 60 },
    children: [
      { classes: "order-2 w-16 h-8" },
      { classes: "order-1 w-24 h-8" },
      { classes: "-order-1 w-10 h-8" },
    ],
  },
  {
    name: "auto-margin-ml-auto",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [{ classes: "w-16 h-8" }, { classes: "ml-auto w-16 h-8" }],
  },
  {
    name: "auto-margin-mx-auto",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [{ classes: "mx-auto w-40 h-8" }],
  },
  {
    name: "auto-margin-my-auto-col",
    category: "flex",
    container: {
      classes: "flex flex-col items-start",
      width: 200,
      height: 200,
    },
    children: [{ classes: "my-auto w-16 h-16" }],
  },
  {
    name: "auto-margin-both-axes",
    category: "flex",
    container: { classes: "flex flex-col", width: 200, height: 200 },
    children: [{ classes: "m-auto w-16 h-16" }],
  },
  {
    name: "min-max-grow-clamp",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [
      { classes: "flex-1 min-w-40 h-8" },
      { classes: "flex-1 max-w-60 h-8" },
      { classes: "flex-1 h-8" },
    ],
  },
  {
    name: "min-max-height-clamp-col",
    category: "flex",
    container: {
      classes: "flex flex-col items-start",
      width: 200,
      height: 200,
    },
    children: [
      { classes: "flex-1 min-h-24 w-16" },
      { classes: "flex-1 max-h-40 w-16" },
      { classes: "flex-1 w-16" },
    ],
  },
  {
    name: "max-width-clamp-shrink",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [{ classes: "max-w-40 w-80 h-8" }, { classes: "w-120 h-8" }],
  },
  {
    name: "padding-all-row",
    category: "flex",
    container: {
      classes: "flex gap-2 items-start p-4",
      width: 300,
      height: 100,
    },
    children: [{ classes: "w-16 h-8" }, { classes: "w-16 h-8" }],
  },
  {
    name: "padding-asymmetric-col",
    category: "flex",
    container: {
      classes: "flex flex-col items-start gap-1 pt-6 px-3 pb-2",
      width: 200,
      height: null,
    },
    children: [{ classes: "w-40 h-8" }, { classes: "w-40 h-8" }],
  },
  {
    name: "percent-width-row",
    category: "flex",
    container: { classes: "flex items-start", width: 300, height: 60 },
    children: [{ classes: "w-1/2 h-8" }, { classes: "w-1/4 h-8" }],
  },
  {
    name: "percent-width-col",
    category: "flex",
    container: {
      classes: "flex flex-col items-start",
      width: 200,
      height: 200,
    },
    children: [{ classes: "w-1/2 h-16" }, { classes: "w-full h-8" }],
  },
  {
    name: "percent-height-col",
    category: "flex",
    container: { classes: "flex flex-col", width: 200, height: 200 },
    children: [{ classes: "h-1/2 w-16" }, { classes: "h-1/4 w-16" }],
  },
  {
    name: "wrap-with-padding",
    category: "flex",
    container: {
      classes: "flex flex-wrap gap-2 p-2 items-start",
      width: 200,
      height: 200,
    },
    children: [{ classes: "w-80 h-20" }, { classes: "w-80 h-20" }],
  },
  {
    name: "flex-col-wrap-justify",
    category: "flex",
    container: {
      classes: "flex flex-col flex-wrap justify-between items-start",
      width: 300,
      height: 120,
    },
    children: [
      { classes: "w-20 h-40" },
      { classes: "w-20 h-40" },
      { classes: "w-20 h-40" },
    ],
  },
  {
    name: "content-sized-row",
    category: "flex",
    container: { classes: "flex gap-2 items-start", width: null, height: null },
    children: [
      { classes: "w-40 h-8" },
      { classes: "w-40 h-16" },
      { classes: "w-40 h-24" },
    ],
  },
  {
    name: "content-sized-col",
    category: "flex",
    container: {
      classes: "flex flex-col gap-1 items-start",
      width: null,
      height: null,
    },
    children: [
      { classes: "w-24 h-8" },
      { classes: "w-48 h-8" },
      { classes: "w-24 h-8" },
    ],
  },
  {
    name: "min-content-probe-row",
    category: "flex",
    container: { classes: "flex items-start", width: 200, height: 60 },
    children: [
      { classes: "flex-1 w-20 h-8", content: { width: 100, height: 8 } },
      { classes: "flex-1 w-20 h-8", content: { width: 60, height: 8 } },
    ],
  },
  {
    name: "grid-cols-3-gap-2",
    category: "grid",
    container: { classes: "grid grid-cols-3 gap-2", width: 300, height: 200 },
    children: [
      { classes: "h-10" },
      { classes: "h-10" },
      { classes: "h-10" },
      { classes: "h-10" },
      { classes: "h-10" },
      { classes: "h-10" },
    ],
  },
  {
    name: "grid-cols-px-fr",
    category: "grid",
    container: {
      classes: "grid grid-cols-[200px_1fr] gap-2",
      width: 300,
      height: 200,
    },
    children: [
      { classes: "h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
    ],
  },
  {
    name: "grid-cols-minmax-zero",
    category: "grid",
    container: {
      classes: "grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-4",
      width: 300,
      height: 80,
    },
    children: [{ classes: "h-8" }, { classes: "h-8" }],
  },
  {
    name: "grid-cols-minmax-auto",
    category: "grid",
    container: {
      classes: "grid grid-cols-[minmax(auto,1fr)_minmax(auto,1fr)] gap-x-2",
      width: 200,
      height: 60,
    },
    children: [
      { classes: "h-8", content: { width: 150, height: 8 } },
      { classes: "h-8", content: { width: 150, height: 8 } },
    ],
  },
  {
    name: "grid-cols-auto-fr-auto",
    category: "grid",
    container: {
      classes: "grid grid-cols-[auto_1fr_auto] gap-2",
      width: 300,
      height: 60,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "h-8" },
      { classes: "w-24 h-8" },
    ],
  },
  {
    name: "grid-cols-px-fr-px",
    category: "grid",
    container: {
      classes: "grid grid-cols-[80px_1fr_120px] gap-2",
      width: 360,
      height: 60,
    },
    children: [{ classes: "h-8" }, { classes: "h-8" }, { classes: "h-8" }],
  },
  {
    name: "grid-cols-repeat-auto-fill",
    category: "grid",
    container: {
      classes: "grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2",
      width: 360,
      height: 200,
    },
    children: [
      { classes: "h-16" },
      { classes: "h-16" },
      { classes: "h-16" },
      { classes: "h-16" },
      { classes: "h-16" },
    ],
  },
  {
    name: "grid-cols-repeat-auto-fit",
    category: "grid",
    container: {
      classes: "grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2",
      width: 360,
      height: 120,
    },
    children: [{ classes: "h-16" }, { classes: "h-16" }],
  },
  {
    name: "grid-rows-px-explicit",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 grid-rows-[40px_80px] gap-2",
      width: 300,
      height: 200,
    },
    children: [
      { classes: "h-full" },
      { classes: "h-full" },
      { classes: "h-full" },
      { classes: "h-full" },
    ],
  },
  {
    name: "grid-auto-rows-px",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 auto-rows-[30px] gap-2",
      width: 300,
      height: 200,
    },
    children: [
      { classes: "h-4" },
      { classes: "h-4" },
      { classes: "h-4" },
      { classes: "h-4" },
      { classes: "h-4" },
    ],
  },
  {
    name: "grid-flow-col-explicit-rows",
    category: "grid",
    container: {
      classes: "grid grid-flow-col grid-rows-2 gap-2",
      width: 300,
      height: 120,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
    ],
  },
  {
    name: "grid-flow-col-auto-cols",
    category: "grid",
    container: {
      classes: "grid grid-flow-col auto-cols-[60px] gap-2",
      width: 300,
      height: 60,
    },
    children: [{ classes: "h-8" }, { classes: "h-8" }, { classes: "h-8" }],
  },
  {
    name: "grid-auto-margin-ml-auto",
    category: "grid",
    container: { classes: "grid grid-cols-2 gap-2", width: 300, height: 60 },
    children: [{ classes: "h-8 w-16" }, { classes: "ml-auto h-8 w-16" }],
  },
  {
    name: "grid-auto-margin-m-auto",
    category: "grid",
    container: { classes: "grid grid-cols-2 gap-2", width: 300, height: 120 },
    children: [{ classes: "m-auto h-8 w-16" }, { classes: "m-auto h-8 w-16" }],
  },
  {
    name: "grid-flow-col-definite-column",
    category: "grid",
    container: {
      classes: "grid grid-flow-col grid-rows-2 gap-2",
      width: 300,
      height: 120,
    },
    children: [
      { classes: "col-start-2 h-8 w-16" },
      { classes: "h-8 w-16" },
      { classes: "h-8 w-16" },
    ],
  },
  {
    name: "grid-flow-col-definite-row",
    category: "grid",
    container: {
      classes: "grid grid-flow-col grid-rows-2 gap-2",
      width: 300,
      height: 120,
    },
    children: [
      { classes: "row-start-2 h-8 w-16" },
      { classes: "h-8 w-16" },
      { classes: "h-8 w-16" },
    ],
  },
  {
    name: "grid-dense-packing",
    category: "grid",
    container: {
      classes: "grid grid-cols-3 grid-flow-dense gap-2",
      width: 300,
      height: 200,
    },
    children: [
      { classes: "col-span-2 h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
    ],
  },
  {
    name: "col-span-2",
    category: "grid",
    container: { classes: "grid grid-cols-3 gap-2", width: 300, height: 200 },
    children: [
      { classes: "col-span-2 h-10" },
      { classes: "h-10" },
      { classes: "h-10" },
      { classes: "h-10" },
    ],
  },
  {
    name: "row-span-2",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 grid-rows-[40px_40px] gap-2",
      width: 300,
      height: 100,
    },
    children: [
      { classes: "row-span-2" },
      { classes: "h-8" },
      { classes: "h-8" },
    ],
  },
  {
    name: "col-start-2",
    category: "grid",
    container: { classes: "grid grid-cols-3 gap-2", width: 300, height: 100 },
    children: [{ classes: "col-start-2 h-8" }, { classes: "h-8" }],
  },
  {
    name: "col-end-3",
    category: "grid",
    container: { classes: "grid grid-cols-3 gap-2", width: 300, height: 100 },
    children: [{ classes: "col-end-3 h-8" }, { classes: "h-8" }],
  },
  {
    name: "grid-column-shorthand",
    category: "grid",
    container: { classes: "grid grid-cols-4 gap-2", width: 300, height: 100 },
    children: [{ classes: "col-[1/3] h-8" }, { classes: "col-[3/5] h-8" }],
  },
  {
    name: "grid-row-shorthand",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 grid-rows-[30px_30px_30px] gap-2",
      width: 300,
      height: 120,
    },
    children: [{ classes: "row-[2/4]" }, { classes: "h-8" }],
  },
  {
    name: "justify-items-center",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 justify-items-center gap-2",
      width: 200,
      height: 100,
    },
    children: [{ classes: "w-16 h-8" }, { classes: "w-16 h-8" }],
  },
  {
    name: "justify-items-end-stretch",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 justify-items-end gap-2",
      width: 200,
      height: 100,
    },
    children: [{ classes: "h-8" }, { classes: "w-16 h-8" }],
  },
  {
    name: "align-items-center-grid",
    category: "grid",
    container: {
      classes: "grid grid-cols-2 items-center gap-2",
      width: 200,
      height: 120,
    },
    children: [{ classes: "h-16 w-16" }, { classes: "h-8 w-16" }],
  },
  {
    name: "justify-content-fixed-tracks",
    category: "grid",
    container: {
      classes: "grid grid-cols-[100px_100px] justify-center gap-2",
      width: 300,
      height: 60,
    },
    children: [{ classes: "h-8" }, { classes: "h-8" }],
  },
  {
    name: "align-content-end-grid",
    category: "grid",
    container: {
      classes: "grid grid-rows-[60px_60px] content-end",
      width: 200,
      height: 300,
    },
    children: [{ classes: "w-16" }, { classes: "w-16" }],
  },
  {
    name: "gap-x-gap-y-fr",
    category: "grid",
    container: {
      classes: "grid grid-cols-[1fr_2fr] gap-x-4 gap-y-2",
      width: 300,
      height: 200,
    },
    children: [
      { classes: "h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
    ],
  },
  {
    name: "justify-self-end-center",
    category: "grid",
    container: { classes: "grid grid-cols-2 gap-2", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8 justify-self-end" },
      { classes: "w-16 h-8 justify-self-center self-end" },
    ],
  },
  {
    name: "grid-stretch-default",
    category: "grid",
    container: { classes: "grid grid-cols-2 gap-2", width: 300, height: 100 },
    children: [{ classes: "h-8" }, { classes: "h-8" }],
  },
  {
    name: "grid-explicit-width-no-stretch",
    category: "grid",
    container: { classes: "grid grid-cols-2 gap-2", width: 300, height: 100 },
    children: [
      { classes: "w-16 h-8 justify-self-stretch" },
      { classes: "h-8" },
    ],
  },
  {
    name: "grid-col-start-placement",
    category: "grid",
    container: { classes: "grid grid-cols-3 gap-2", width: 300, height: 100 },
    children: [
      { classes: "col-start-3 h-8" },
      { classes: "h-8" },
      { classes: "h-8" },
    ],
  },
  {
    name: "grid-content-sized",
    category: "grid",
    container: { classes: "grid grid-cols-2 gap-2", width: null, height: null },
    children: [
      { classes: "w-20 h-8" },
      { classes: "w-20 h-8" },
      { classes: "w-20 h-8" },
      { classes: "w-20 h-8" },
    ],
  },
  {
    name: "grid-rows-fr",
    category: "grid",
    container: {
      classes: "grid grid-rows-[1fr_2fr] grid-cols-2 gap-2",
      width: 200,
      height: 300,
    },
    children: [
      { classes: "h-10 w-16" },
      { classes: "h-10 w-16" },
      { classes: "h-10 w-16" },
      { classes: "h-10 w-16" },
    ],
  },
  {
    name: "lowered-col-gap-start",
    category: "lowered",
    container: {
      classes: "flex flex-col gap-2 items-start",
      width: null,
      height: null,
    },
    children: [
      { classes: "w-24 h-8" },
      { classes: "w-24 h-8" },
      { classes: "w-24 h-8" },
    ],
  },
  {
    name: "lowered-row-center",
    category: "lowered",
    container: {
      classes: "flex items-center gap-3",
      width: null,
      height: null,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-24" },
      { classes: "w-16 h-12" },
    ],
  },
  {
    name: "lowered-col-center-gap-y",
    category: "lowered",
    container: {
      classes: "flex flex-col items-center gap-y-4",
      width: null,
      height: null,
    },
    children: [{ classes: "w-40 h-8" }, { classes: "w-40 h-8" }],
  },
  {
    name: "lowered-row-end-gap-x",
    category: "lowered",
    container: { classes: "flex items-end gap-x-2", width: null, height: null },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-24" },
      { classes: "w-32 h-16" },
    ],
  },
  {
    name: "lowered-col-end-gap",
    category: "lowered",
    container: {
      classes: "flex flex-col items-end gap-2",
      width: null,
      height: null,
    },
    children: [
      { classes: "w-16 h-8" },
      { classes: "w-16 h-8" },
      { classes: "w-32 h-8" },
    ],
  },
  {
    name: "lowered-col-padding",
    category: "lowered",
    container: {
      classes: "flex flex-col items-center p-2 gap-1",
      width: null,
      height: null,
    },
    children: [{ classes: "w-20 h-8" }, { classes: "w-20 h-8" }],
  },
  {
    name: "lowered-col-asymmetric-padding",
    category: "lowered",
    container: {
      classes: "flex flex-col gap-2 items-start pt-4 px-2",
      width: null,
      height: null,
    },
    children: [{ classes: "w-40 h-8" }, { classes: "w-24 h-8" }],
  },
];
