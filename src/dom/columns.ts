export const attachments: ReadonlySet<string> = new Set([
  "dialog",
  "sn-inspector",
  "sn-actions",
  "sn-bar",
  "sn-context-menu",
  "sn-drag-image",
  "ios:scene-accessory",
  "sn-search",
  "sn-swipe-actions",
  "sn-toolbar",
  "sn-toolbar-spacer",
]);

const positioned = /(?:^|;)\s*position\s*:\s*(?:absolute|fixed)\b/i;

function isPositioned(classes: unknown, style: unknown): boolean {
  const tokens = typeof classes === "string" ? classes.split(/\s+/) : [];
  return (
    tokens.includes("absolute") ||
    tokens.includes("fixed") ||
    (typeof style === "string" && positioned.test(style))
  );
}

export function isSplitColumn(
  name: string,
  attributes: Readonly<Record<string, unknown>>,
): boolean {
  return (
    !attachments.has(name) &&
    attributes.slot === undefined &&
    attributes.removed !== true &&
    !isPositioned(attributes.class, attributes.style)
  );
}
