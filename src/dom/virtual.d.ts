declare module "virtual:sveltenative/dom-icons" {
  import type { VectorIcon } from "@sveltenative/core/icons";

  const iconOf: (name: string) => VectorIcon | undefined;
  export default iconOf;
}
declare module "virtual:sveltenative/entry" {}
declare module "virtual:sveltenative/styles" {}
interface ImportMetaEnv {
  readonly SSR: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
