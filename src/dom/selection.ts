export type Tag = string | number;
export type Selected = Tag | null | Array<Tag>;
export type SelectionMode = "replace" | "toggle" | "extend";

export function isTag(value: unknown): value is Tag {
  return typeof value === "string" || typeof value === "number";
}

function isSame(value: unknown, next: Selected): boolean {
  if (!Array.isArray(next) || !Array.isArray(value)) return value === next;
  return (
    value.length === next.length &&
    next.every((tag, index) => value[index] === tag)
  );
}

export class RowSelection {
  readonly #multiple: () => boolean;
  readonly #value: () => unknown;
  readonly #change: (value: Selected) => void;
  #anchor: Tag | undefined;
  #base: Array<Tag> = [];
  #emitted: Array<Tag> = [];

  constructor(options: {
    multiple: () => boolean;
    value: () => unknown;
    change: (value: Selected) => void;
  }) {
    this.#multiple = options.multiple;
    this.#value = options.value;
    this.#change = options.change;
  }

  #extend(
    rows: ReadonlyArray<Tag | undefined>,
    index: number,
    origin: number,
  ): void {
    const isOurs = isSame(this.tags, this.#emitted);
    const base = isOurs ? this.#base : this.#present(rows);
    if (!isOurs) this.#anchor = base[0];
    const anchor = this.#anchor == null ? -1 : rows.indexOf(this.#anchor);
    const from = anchor === -1 ? origin : anchor;
    const chosen = new Set(base);
    const range = rows.slice(Math.min(from, index), Math.max(from, index) + 1);
    for (const tag of range) {
      if (tag != null) chosen.add(tag);
    }
    if (!isOurs) this.#base = base;
    if (anchor === -1) this.#anchor = rows[from];
    this.#emitted = this.#ordered(rows, chosen);
    this.#emit(this.#emitted);
  }

  #present(rows: ReadonlyArray<Tag | undefined>): Array<Tag> {
    return this.#ordered(rows, new Set(this.tags));
  }

  #ordered(
    rows: ReadonlyArray<Tag | undefined>,
    chosen: ReadonlySet<Tag>,
  ): Array<Tag> {
    return [
      ...new Set(
        rows.filter((tag): tag is Tag => tag != null && chosen.has(tag)),
      ),
    ];
  }

  #emit(next: Selected): void {
    if (!isSame(this.#value(), next)) this.#change(next);
  }

  get multiple(): boolean {
    return this.#multiple();
  }

  get tags(): Array<Tag> {
    const value = this.#value();
    if (this.multiple) return Array.isArray(value) ? value.filter(isTag) : [];
    return isTag(value) ? [value] : [];
  }

  has(tag: unknown): boolean {
    return isTag(tag) && this.tags.includes(tag);
  }

  select(
    rows: ReadonlyArray<Tag | undefined>,
    index: number,
    mode: SelectionMode,
    origin = index,
  ): void {
    const tag = rows[index];
    if (!this.multiple) {
      this.#emit(tag ?? null);
      return;
    }
    if (mode === "extend") {
      this.#extend(rows, index, origin);
      return;
    }
    const current = this.#present(rows);
    let chosen = new Set(tag == null ? [] : [tag]);
    if (mode === "toggle") {
      chosen = new Set(current);
      if (tag != null && !chosen.delete(tag)) chosen.add(tag);
    }
    this.#anchor = tag;
    this.#base = this.#ordered(rows, chosen);
    this.#emitted = this.#base;
    this.#emit(this.#base);
  }

  selectAll(rows: ReadonlyArray<Tag | undefined>): void {
    if (!this.multiple) return;
    this.#base = this.#ordered(rows, new Set(rows.filter(isTag)));
    this.#emitted = this.#base;
    this.#emit(this.#base);
  }
}
