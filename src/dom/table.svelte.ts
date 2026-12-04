import type { Attachment } from "svelte/attachments";
import { createContext } from "svelte";
import type { TableSort } from "../elements.ts";
import type { RowSelection, SelectionMode, Tag } from "./selection.ts";
import { compare } from "./context.svelte.ts";

export type ColumnHandle = object;

const controls =
  'a[href], button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="checkbox"], [role="switch"]';

export class TableModel {
  readonly #selectable: () => boolean;
  readonly #sortable: () => boolean;
  readonly #sort: () => TableSort | null | undefined;
  readonly #resort: (sort: TableSort) => void;
  readonly #rows = new WeakMap<Element, () => Tag | undefined>();
  readonly #cells = new WeakMap<ColumnHandle, Element>();
  readonly selection: RowSelection;
  columns: Array<ColumnHandle> = $state.raw([]);
  active: HTMLTableRowElement | null = $state(null);
  body: HTMLTableSectionElement | undefined = $state();

  focus = (event: FocusEvent): void => {
    if (!this.selectable || event.target !== event.currentTarget) return;
    const rows = this.#ordered();
    const selected = rows.find((row) =>
      this.selection.has(this.#rows.get(row)?.()),
    );
    (selected ?? rows[0])?.focus();
  };

  focusin = (event: FocusEvent): void => {
    const row = this.#rowOf(event.target);
    if (row != null && row === event.target) this.active = row;
  };

  click = (event: MouseEvent): void => {
    const row = this.#rowOf(event.target);
    if (row == null || !this.selectable) return;
    const control =
      event.target instanceof Element ? event.target.closest(controls) : null;
    if (control != null && row.contains(control)) return;
    const origin = this.active;
    row.focus();
    const multiple = this.selection.multiple ? "toggle" : "replace";
    const mode = event.shiftKey ? "extend" : multiple;
    this.#select(this.#ordered(), row, mode, origin);
  };

  keydown = (event: KeyboardEvent): void => {
    const row = this.#rowOf(event.target);
    if (row == null || row !== event.target || !this.selectable) return;
    const rows = this.#ordered();
    const index = rows.indexOf(row);
    const { multiple } = this.selection;
    let next: number;
    switch (event.key) {
      case "ArrowDown": {
        next = Math.min(index + 1, rows.length - 1);
        break;
      }
      case "ArrowUp": {
        next = Math.max(index - 1, 0);
        break;
      }
      case "Home": {
        next = 0;
        break;
      }
      case "End": {
        next = rows.length - 1;
        break;
      }
      case " ": {
        event.preventDefault();
        const toggle = multiple ? "toggle" : "replace";
        this.#select(rows, row, event.shiftKey ? "extend" : toggle);
        return;
      }
      case "a":
      case "A": {
        if (!multiple || !(event.metaKey || event.ctrlKey)) return;
        event.preventDefault();
        this.selection.selectAll(
          rows.map((candidate) => this.#rows.get(candidate)?.()),
        );
        return;
      }
      default: {
        return;
      }
    }
    event.preventDefault();
    const target = rows[next];
    if (target == null) return;
    target.focus();
    if (!multiple) this.#select(rows, target, "replace");
    else if (event.shiftKey) this.#select(rows, target, "extend", row);
  };

  observe = (header: Element): (() => void) => {
    const observer = new MutationObserver(() => {
      this.#order();
    });
    observer.observe(header, { childList: true });
    return () => {
      observer.disconnect();
    };
  };

  constructor(options: {
    selection: RowSelection;
    selectable: () => boolean;
    sortable: () => boolean;
    sort: () => TableSort | null | undefined;
    resort: (sort: TableSort) => void;
  }) {
    this.selection = options.selection;
    this.#selectable = options.selectable;
    this.#sortable = options.sortable;
    this.#sort = options.sort;
    this.#resort = options.resort;
  }

  #order(): void {
    const ordered = this.columns.toSorted((left, right) =>
      compare(this.#cells.get(left), this.#cells.get(right)),
    );
    if (ordered.some((candidate, index) => candidate !== this.columns[index]))
      this.columns = ordered;
  }

  #ordered(): Array<HTMLTableRowElement> {
    return this.body == null
      ? []
      : [...this.body.rows].filter((row) => this.#rows.has(row));
  }

  #rowOf(target: EventTarget | null): HTMLTableRowElement | null {
    if (!(target instanceof Element)) return null;
    const row = target.closest("tr");
    return row != null && this.#rows.has(row) ? row : null;
  }

  #select(
    rows: Array<HTMLTableRowElement>,
    row: HTMLTableRowElement,
    mode: SelectionMode,
    origin: HTMLTableRowElement | null = row,
  ): void {
    const tags = rows.map((candidate) => this.#rows.get(candidate)?.());
    const index = rows.indexOf(row);
    const from = origin == null ? -1 : rows.indexOf(origin);
    this.selection.select(tags, index, mode, from === -1 ? index : from);
  }

  get selectable(): boolean {
    return this.#selectable();
  }

  get sortable(): boolean {
    return this.#sortable();
  }

  add(column: ColumnHandle): () => void {
    this.columns = [...this.columns, column];
    return () => {
      this.columns = this.columns.filter((candidate) => candidate !== column);
    };
  }

  place(column: ColumnHandle, cell: Element): void {
    this.#cells.set(column, cell);
    this.#order();
  }

  position(column: ColumnHandle): number {
    return this.columns.indexOf(column);
  }

  order(key: string | number): TableSort["order"] | undefined {
    const sort = this.#sort();
    if (sort?.column !== key) return undefined;
    return sort.order === "reverse" ? "reverse" : "forward";
  }

  sortBy(key: string | number): void {
    const order = this.order(key);
    this.#resort({
      column: key,
      order: order === "forward" ? "reverse" : "forward",
    });
  }

  row(tag: () => Tag | undefined): Attachment<HTMLTableRowElement> {
    return (element) => {
      this.#rows.set(element, tag);
      return () => {
        this.#rows.delete(element);
        if (this.active === element) this.active = null;
      };
    };
  }
}

export const [getTable, setTable] = createContext<TableModel>();
