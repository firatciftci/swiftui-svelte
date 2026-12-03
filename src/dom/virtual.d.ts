declare module "virtual:sveltenative/entry" {}
declare module "virtual:sveltenative/styles" {}
interface ImportMetaEnv {
  readonly SSR: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
