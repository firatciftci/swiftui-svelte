declare module "virtual:sveltenative/dom-icons" {
  import type { VectorIcon } from "@sveltenative/core/icons";

  const iconOf: (name: string) => VectorIcon | undefined;
  export default iconOf;
}
declare module "virtual:sveltenative/dom-config" {
  const configOf: (element: string) => unknown;
  export default configOf;
}
declare module "virtual:sveltenative/dom-images" {
  const images: ReadonlyMap<string, ReadonlyArray<readonly [string, number]>>;
  export default images;
}
declare module "virtual:sveltenative/entry" {}
declare module "virtual:sveltenative/styles" {}
interface ImportMetaEnv {
  readonly SSR: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
