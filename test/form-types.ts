import { enhance } from "swiftui-svelte/kit/forms";

export function submit(form: HTMLFormElement): void {
  // @ts-expect-error a swiftui-svelte app has no <form>, so enhance names superForm instead
  enhance(form);
}
