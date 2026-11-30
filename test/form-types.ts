import { enhance } from "@sveltenative/swiftui/kit/forms";

export function submit(form: HTMLFormElement): void {
  // @ts-expect-error a Svelte Native app has no <form>, so enhance names superForm instead
  enhance(form);
}
