import { parseDeclarations } from "./tailwind/css-declarations.ts";
import { styleRules } from "./tailwind/css-rules.ts";
import { registerStyleMapper } from "./tailwind/runtime.ts";

registerStyleMapper((text) => {
  const { rules, problems } = styleRules(parseDeclarations(text), { order: 0 });
  return {
    rules,
    problems: problems.map(
      ({ declaration, reason }) => `"${declaration}": ${reason}`,
    ),
  };
});
