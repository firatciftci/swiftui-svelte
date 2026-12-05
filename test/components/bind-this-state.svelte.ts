export const view: {
  show: boolean;
  items: Array<string>;
  tag: string;
  clicked: unknown;
} = $state({
  show: true,
  items: ["a", "b", "c"],
  tag: "section",
  clicked: null,
});

export const bound: {
  div: HTMLDivElement | null;
  functional: HTMLElement | null;
  refs: Array<HTMLElement | null>;
  dynamic: HTMLElement | null;
  button: HTMLButtonElement | null;
} = $state({
  div: null,
  functional: null,
  refs: [],
  dynamic: null,
  button: null,
});

export const attached: { button: unknown } = { button: null };

export function resetBindThis(): void {
  view.show = true;
  view.items = ["a", "b", "c"];
  view.tag = "section";
  view.clicked = null;
  bound.refs = [];
  attached.button = null;
}
