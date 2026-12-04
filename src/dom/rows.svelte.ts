import type { Snippet } from "svelte";
import type { Attachment } from "svelte/attachments";
import { createContext } from "svelte";
import type { RowMove } from "../elements.ts";
import type { EditMode } from "./context.svelte.ts";
import { isSet } from "./modifiers.ts";

export type Edge = "leading" | "trailing";

export type SwipeActions = {
  readonly edge: Edge;
  readonly isFull: boolean;
  readonly children: Snippet | undefined;
};

export function swipeActions(options: {
  edge: () => unknown;
  fullswipe: () => unknown;
  children: () => Snippet | undefined;
}): SwipeActions {
  return {
    get edge() {
      return options.edge() === "leading" ? "leading" : "trailing";
    },
    get isFull() {
      const fullswipe = options.fullswipe();
      return fullswipe == null || isSet(fullswipe);
    },
    get children() {
      return options.children();
    },
  };
}

export class RowModel {
  actions: Array<SwipeActions> = $state.raw([]);
  holdsSection = $state(false);

  add(actions: SwipeActions): () => void {
    this.actions = [...this.actions, actions];
    return () => {
      this.actions = this.actions.filter((candidate) => candidate !== actions);
    };
  }

  on(edge: Edge): SwipeActions | undefined {
    return this.actions.findLast((actions) => actions.edge === edge);
  }
}

type Drag = {
  readonly row: Element;
  readonly from: number;
  readonly to: number;
  readonly extent: number;
  readonly offset: number;
};

export class RowGroup {
  readonly #deletes: () => boolean;
  readonly #moves: () => boolean;
  readonly #delete: (indices: Array<number>) => void;
  readonly #move: (move: RowMove) => void;
  readonly #rows = new WeakSet<Element>();
  #container: Element | undefined;
  readonly mode: EditMode;
  drag: Drag | null = $state.raw(null);

  contain: Attachment = (container) => {
    this.#container = container;
    return () => {
      if (this.#container === container) this.#container = undefined;
    };
  };

  row: Attachment = (row) => {
    this.#rows.add(row);
    return () => {
      this.#rows.delete(row);
      if (this.drag?.row === row) this.drag = null;
    };
  };

  constructor(options: {
    mode: EditMode;
    deletes: () => boolean;
    moves: () => boolean;
    delete: (indices: Array<number>) => void;
    move: (move: RowMove) => void;
  }) {
    this.mode = options.mode;
    this.#deletes = options.deletes;
    this.#moves = options.moves;
    this.#delete = options.delete;
    this.#move = options.move;
  }

  get editing(): boolean {
    return this.mode.active;
  }

  get deletes(): boolean {
    return this.#deletes();
  }

  get moves(): boolean {
    return this.#moves();
  }

  rows(): Array<Element> {
    if (this.#container == null) return [];
    return [...this.#container.children].filter((row) => this.#rows.has(row));
  }

  indexOf(row: Element): number {
    return this.rows().indexOf(row);
  }

  delete(row: Element): void {
    const index = this.indexOf(row);
    if (index !== -1) this.#delete([index]);
  }

  move(from: number, to: number): void {
    const count = this.rows().length;
    if (from === to || from < 0 || to < 0 || from >= count || to >= count)
      return;
    this.#move({ from: [from], to: to > from ? to + 1 : to });
  }

  shift(row: Element | undefined): number {
    const { drag } = this;
    if (drag == null || row == null || row === drag.row) return 0;
    const index = this.indexOf(row);
    if (drag.from < index && index <= drag.to) return -drag.extent;
    if (drag.to <= index && index < drag.from) return drag.extent;
    return 0;
  }
}

const [getRows, setRows, hasRows] = createContext<RowGroup | null>();
const [getRow, setRow, hasRow] = createContext<RowModel | null>();

export { setRow, setRows };

export function rowsOf(): RowGroup | null {
  return hasRows() ? getRows() : null;
}

export function rowOf(): RowModel | null {
  return hasRow() ? getRow() : null;
}
