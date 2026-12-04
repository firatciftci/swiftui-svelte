declare module "virtual:sveltenative/dom-icons" {
  const iconOf: (
    name: string,
  ) => readonly [body: string, width: number, height: number] | undefined;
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
