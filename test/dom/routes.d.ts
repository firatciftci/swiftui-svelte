declare module "virtual:sveltenative/routes" {
  import type { Definitions } from "../../src/kit/types.ts";
  export const root: Definitions["root"];
  export const routes: Definitions["routes"];
  export const matchers: Definitions["matchers"];
  export const hooks: Definitions["hooks"];
}
