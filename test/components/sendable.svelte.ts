export const handles: { child: HTMLElement | null } = $state({ child: null });

export const unsendable: {
  attributes: Record<string, unknown>;
  label: string;
  show: boolean;
} = $state({ attributes: {}, label: "before", show: false });

export function resetUnsendable(): void {
  unsendable.attributes = {};
  unsendable.label = "before";
  unsendable.show = false;
}

export class FailsOnSecondRead {
  reads = 0;

  constructor() {
    Object.defineProperty(this, "value", {
      enumerable: true,
      get: () => {
        this.reads++;
        if (this.reads > 1) throw new Error("read twice");
        return 1;
      },
    });
  }
}
