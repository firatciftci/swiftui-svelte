import { VERSION } from "svelte/compiler";

const linearReverse: Array<readonly [string, string]> = [
  [
    `					for (j = 0; j < stashed.length; j += 1) {
						seen.delete(stashed[j]);
					}

					link(state, a.prev, b.next);
					link(state, prev, a);
					link(state, b, start);

					current = start;
					prev = b;
					i -= 1;

					matched = [];
					stashed = [];
`,
    `					link(state, a.prev, b.next);
					link(state, prev, a);
					link(state, b, start);

					var k = seen.get(effect);

					if (stashed[k] === effect) {
						for (j = k; j < stashed.length; j += 1) {
							seen.delete(stashed[j]);
						}

						stashed.length = k;
						matched = [effect];
						prev = effect;
						current = skip_to_branch(effect.next);
					} else {
						for (j = 0; j < stashed.length; j += 1) {
							seen.delete(stashed[j]);
						}

						current = start;
						prev = b;
						i -= 1;

						matched = [];
						stashed = [];
					}
`,
  ],
  [
    "(seen ??= new Set()).add(current);",
    "(seen ??= new Map()).set(current, stashed.length);",
  ],
  ["for (effect of seen) {", "for (effect of seen.keys()) {"],
];

const patches: Array<{
  file: string;
  purpose: string;
  marker: string;
  edits: Array<readonly [string, string]>;
}> = [
  {
    file: "client/dom/blocks/each.js",
    purpose:
      "Svelte's keyed each block so that reversing a long list doesn't slow down",
    marker: "(seen ??= new Map()).set(current, stashed.length)",
    edits: linearReverse,
  },
  {
    file: "client/dom/elements/events.js",
    purpose:
      "Svelte's warning for event handlers so that it names a capture handler only for an event that is in its capture phase",
    marker: "eventPhase === Event.CAPTURING_PHASE",
    edits: [
      [
        "args[0]?.eventPhase < Event.BUBBLING_PHASE",
        "args[0]?.eventPhase === Event.CAPTURING_PHASE",
      ],
    ],
  },
  {
    file: "client/dom/blocks/snippet.js",
    purpose:
      "Svelte's snippets for custom renderers so that rendering a snippet as text throws in development, the same way it does in the DOM",
    marker:
      "if (Object.hasOwn(fn, 'toString')) wrapped.toString = fn.toString;",
    edits: [
      [
        "(wrapped).__renderer = renderer;",
        "(wrapped).__renderer = renderer;\n\tif (Object.hasOwn(fn, 'toString')) wrapped.toString = fn.toString;",
      ],
    ],
  },
  {
    file: "client/dev/validation.js",
    purpose:
      "Svelte's argument check for snippets so that calling a snippet without an anchor throws Svelte's error under a custom renderer too",
    marker: "anchor === null ||",
    edits: [
      [
        "if (!current_renderer && (typeof anchor !== 'object' || !(anchor instanceof Node))) {",
        "if (typeof anchor !== 'object' || anchor === null || (!current_renderer && !(anchor instanceof Node))) {",
      ],
    ],
  },
  {
    file: "client/index.js",
    purpose:
      "Svelte's client exports so that transition directives under a custom renderer can join Svelte's intros and outros",
    marker: "export { should_intro } from './render.js';",
    edits: [
      [
        "export { cross, is_crossing } from './custom-renderer/cross.js';",
        [
          "export { cross, is_crossing } from './custom-renderer/cross.js';",
          "export { should_intro } from './render.js';",
          "export { queue_micro_task } from './dom/task.js';",
          "export { without_reactive_context } from './dom/elements/bindings/shared.js';",
          "export { loop } from './loop.js';",
          "export { BLOCK_EFFECT, EFFECT_TRANSPARENT, REACTION_RAN } from './constants.js';",
        ].join("\n"),
      ],
    ],
  },
  {
    file: "flags/custom-renderer.js",
    purpose:
      "Svelte's flag for custom renderers so that development builds warn when code compares a state proxy with the value it proxies",
    marker: "init_array_prototype_warnings",
    edits: [
      [
        "import { enable_custom_renderers_flag } from './index.js';",
        "import { DEV } from 'esm-env';\nimport { init_array_prototype_warnings } from '../client/dev/equality.js';\nimport { enable_custom_renderers_flag } from './index.js';",
      ],
      [
        "enable_custom_renderers_flag();",
        "enable_custom_renderers_flag();\n\nif (DEV) init_array_prototype_warnings();",
      ],
    ],
  },
];

export function fixSvelte(
  code: string,
  id: string,
): { code: string; map: null } | null {
  const file = (id.split("?", 1)[0] ?? "").replaceAll("\\", "/");
  const patch = patches.find((entry) =>
    file.endsWith(`/svelte/src/internal/${entry.file}`),
  );
  if (patch == null || code.includes(patch.marker)) return null;
  let fixed = code;
  for (const [before, after] of patch.edits) {
    const index = fixed.indexOf(before);
    if (index === -1 || fixed.includes(before, index + 1)) {
      throw new Error(
        `svelteNative(): Svelte Native patches ${patch.purpose}, but Svelte ${VERSION} changed that code and the patch no longer applies. Install a Svelte version that this version of Svelte Native supports, or update sveltenative.`,
      );
    }
    fixed = fixed.slice(0, index) + after + fixed.slice(index + before.length);
  }
  return { code: fixed, map: null };
}
