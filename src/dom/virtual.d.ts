declare module "virtual:sveltenative/dom-icons" {
  const icons: Readonly<
    Partial<
      Record<string, readonly [body: string, width: number, height: number]>
    >
  >;
  export default icons;
}
declare module "virtual:sveltenative/entry" {}
declare module "virtual:sveltenative/styles" {}
interface ImportMetaEnv {
  readonly SSR: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
