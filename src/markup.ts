import { vectorElements } from "./tailwind/native-style.ts";

export const textContainers: ReadonlySet<string> = new Set(
  "txt a b br code del em i ins kbd mark s span strong sub sup u blockquote h1 h2 h3 h4 h5 h6 li p pre td th text tspan".split(
    " ",
  ),
);

export const markupTags: ReadonlySet<string> = new Set(
  [
    ...textContainers,
    ..."hr img ol table tbody tfoot thead tr ul".split(" "),
    ...vectorElements.split(" "),
  ].filter((name) => name !== "txt"),
);
