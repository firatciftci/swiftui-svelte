# Forms

A form in Svelte Native is a `form` that has the grouped look of the Settings app, with its rows grouped into `sn-section` elements. The controls are SwiftUI's own, so they handle Dynamic Type, VoiceOver, AutoFill, and the keyboard for you. Each control is an HTML-named element, where `input` picks a native control by its `type` and `select` picks from its `option` children.

## A sign-up form

```svelte
<script lang="ts">
  import { ref } from "@sveltenative/swiftui";

  let name = $state("");
  let email = $state("");
  let plan = $state<string | number>("free");
  let newsletter = $state(true);
  let submitted = $state(false);
  const emailField = ref();

  const valid = $derived(name.trim() !== "" && email.includes("@"));
</script>

<sn-stack>
  <sn-screen title="Sign up">
    <form onsubmit={() => (submitted = true)}>
      <sn-section header="About you">
        <input
          type="text"
          placeholder="Name"
          autocomplete="name"
          enterkeyhint="next"
          required
          bind:value={name}
          onchange={() => emailField.focus()}
        />
        <input
          {@attach emailField}
          type="email"
          placeholder="Email"
          autocomplete="email"
          autocapitalize="none"
          autocorrect="off"
          enterkeyhint="done"
          required
          bind:value={email}
        />
      </sn-section>
      <sn-section header="Plan" footer="You can change your plan at any time.">
        <label>
          Plan
          <select bind:value={plan}>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </select>
        </label>
        <label>
          Send me the newsletter
          <input type="checkbox" bind:checked={newsletter} />
        </label>
      </sn-section>
      <sn-section>
        <button type="submit" disabled={!valid}>Create account</button>
      </sn-section>
    </form>
    {#if submitted}
      <alert
        title="Welcome, {name}!"
        onpresentedchange={() => (submitted = false)}
      >
        <button role="cancel">OK</button>
      </alert>
    {/if}
  </sn-screen>
</sn-stack>
```

## Binding values

`bind:` works on elements, as it does on the web: `<input type="text" bind:value={name} />` keeps `name` in sync with the field, and `<input type="checkbox" bind:checked={on} />` keeps `on` in sync with the toggle. It needs `svelteNativePreprocess()` in `svelte.config.js`, as in [Getting started](getting-started.md), which rewrites each `bind:` into the attribute and a handler for the event that changes it. [Elements](elements.md#binding-values) lists what each element can bind.

Elements are controlled: the control shows the value from your state, and when the user changes it, the element reports that change through its event, such as `oninput` or `onchange`. When your state ends up different from what the user entered, the control changes back to match it. To change a value before it reaches your state, you can use a function binding: `bind:value={() => code, (value) => (code = value.replaceAll(/\D/g, ""))}` keeps only the digits, and the field never shows the rejected characters. Without `bind:`, pass `value` and update your state in `oninput`, which works the same way. Update the state synchronously in the handler, because the control reverts to whatever the state holds once the handler returns. A control with neither `bind:` nor a handler of its own for the event keeps whatever the user types, as a browser control does, so `value="draft"` only sets the starting text.

## Text fields and keyboards

- `type` picks the kind of text and the keyboard that goes with it: `text`, `email`, `password` (which hides what the user types), `search`, `tel`, or `url`, and `inputmode` overrides the keyboard alone, such as `numeric`.
- `autocomplete` tells the system what the field holds, such as `email`, `username`, `current-password`, `new-password`, or `one-time-code`, so that it can offer autofill and saved passwords.
- `enterkeyhint` sets the label on the Return key, such as `next`, `done`, `go`, or `send`, and pressing Return or leaving the field runs `onchange`, which also submits the form when the field sits inside a `form`.
- `autocapitalize` and `autocorrect` turn off capitalization and autocorrection, which you'll want for email addresses and user names.
- `debounce` waits until the user stops typing before `oninput` runs, which helps when each change starts a search.
- A `textarea` edits longer text, with a field that grows as the user types more lines.

## Numbers and dates

An `input` with `type="number"` edits a number and puts a stepper beside the field. Its value is a number, or `null` when the field is empty, and `min`, `max`, and `step` set the limits and the amount each press adds or subtracts. In `oninput` and `onchange`, `event.currentTarget.valueAsNumber` holds the number, and `bind:value` works on it as on any field, and because the field doesn't format the number for the locale, you format it yourself when you display it. An `input` with `type="range"` is a slider from `min` to `max`, which picks a number by dragging.

The date and time types, `date`, `time`, `datetime-local`, `month`, and `week`, take their value as a string in a fixed format, such as `2026-12-01` for `date`, and `min` and `max` use the same format. Their `variant` picks how the control looks: `automatic`, `compact`, `graphical`, or `wheel`. Until the user picks a date, a `date` input without a `value` shows nothing; `onchange` runs each time they pick one.

## Moving focus

`ref()` gives you an element's methods, so `field.focus()` moves the cursor to a field and `field.blur()` hides the keyboard. Calling `focus()` in the previous field's `onchange`, as in the form above, lets the user move from field to field with the Return key. To track focus in your state instead, use `bind:focused`, which becomes true when the field gains focus and false when it loses it, and setting it moves focus to the field or away from it.

To add a Done button above the keyboard, set `donelabel` on the field, such as `donelabel="Done"`, and the button, which shows only while that field has focus, hides the keyboard when tapped. For other buttons above the keyboard, put an `sn-toolbar` with `placement="keyboard"` on the screen. To let the user hide the keyboard by scrolling, set `scrolldismisseskeyboard="interactively"` on the `form`.

## Validation

On submit, a `form` checks each enabled, named control against its attributes: a `required` control that's empty or unchecked, `minlength` and `maxlength`, `pattern` on text inputs, `min` and `max` on number, range, and date inputs, and the shape of `type="email"` and `type="url"` inputs. The `onsubmit` doesn't run when a control fails, and the first failing control runs `oninvalid` with the message in its `validationMessage` and gets the focus. Set `novalidate` on the `form` if you want to skip the checks and handle validation yourself.

Keep your own validation in `$derived` state, as `valid` is in the form above, and pass it to `disabled` on the submit button. Show messages next to the field they're about, with a `p` in the same section or in the section's `footer`. Because elements are controlled, you can also reject input as the user types: `oninput={(event) => (code = event.currentTarget.value.replace(/\D/g, "").slice(0, 6))}` keeps a field to six digits, and the field shows the cleaned-up text.

To validate against a schema, use Superforms with a schema library such as zod, as [Superforms and zod](libraries.md#superforms-and-zod) shows. `superForm` checks each field as the user types, and `validateForm()` checks them all before you send the data.

## Saving the form

To keep a draft when the user leaves the app, store it with `restorable` from `@sveltenative/swiftui/app`, which saves to `localStorage` whenever the value changes. In the form's `onsubmit`, read the values from your state, or collect every named control with `new FormData(event.currentTarget)` as you would on the web, and then send them with `fetch`. [Loading data](loading-data.md) shows how to show progress and errors while the request runs.
