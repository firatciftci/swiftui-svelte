export const handles: {
  field: HTMLInputElement | null;
  form: HTMLFormElement | null;
  list: HTMLElement | null;
  send: HTMLButtonElement | null;
} = $state({ field: null, form: null, list: null, send: null });

export const nodes: { field: unknown } = { field: null };

export const formEvents: Array<string> = [];

export const fields = $state({ email: "" });
