export const handles: {
  dialog: HTMLDialogElement | null;
  field: HTMLInputElement | null;
  form: HTMLFormElement | null;
  list: HTMLElement | null;
  send: HTMLButtonElement | null;
} = $state({ dialog: null, field: null, form: null, list: null, send: null });

export const nodes: { field: unknown } = { field: null };

export const formEvents: Array<string> = [];

export const fields = $state({ email: "" });

export const dialog = $state({ isOpen: false, confirms: false });

export const dialogEvents: Array<string> = [];
