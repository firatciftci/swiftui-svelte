# Forms

A form in Svelte Native is a `formview`, the grouped look of the Settings app, with its rows grouped into `sn-section` elements. The controls are SwiftUI's own, so they handle Dynamic Type, VoiceOver, AutoFill, and the keyboard for you.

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
    <formview>
      <sn-section header="About you">
        <textfield
          placeholder="Name"
          autocomplete="name"
          submitlabel="next"
          bind:value={name}
          onsubmit={() => emailField.focus()}
        ></textfield>
        <textfield
          {@attach emailField}
          placeholder="Email"
          keyboard="email"
          autocomplete="email"
          autocapitalize="never"
          autocorrect={false}
          submitlabel="done"
          bind:value={email}
        ></textfield>
      </sn-section>
      <sn-section header="Plan" footer="You can change your plan at any time.">
        <picker label="Plan" bind:value={plan}>
          <choice value="free">Free</choice>
          <choice value="pro">Pro</choice>
        </picker>
        <toggle bind:checked={newsletter}>Send me the newsletter</toggle>
      </sn-section>
      <sn-section>
        <button disabled={!valid} onclick={() => (submitted = true)}
          >Create account</button
        >
      </sn-section>
    </formview>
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

`bind:` works on elements, as it does on the web: `<textfield bind:value={name}></textfield>` keeps `name` in sync with the field, and `<toggle bind:checked={on}></toggle>` keeps `on` in sync with the toggle. It needs `svelteNativePreprocess()` in `svelte.config.js`, as in [Getting started](getting-started.md), which rewrites each `bind:` into the attribute and a handler for the event that changes it. [Elements](elements.md#binding-values) lists what each element can bind.

Elements are controlled. A control shows the value from your state, and when the user changes it, the element reports the change through its event, such as `oninput` or `onchange`. If your state ends up different from what the user entered, the control changes back to match. To change a value before it reaches your state, use a function binding: `bind:value={() => code, (value) => (code = value.replaceAll(/\D/g, ""))}` keeps only the digits, and the field never shows the rejected characters. Without `bind:`, pass `value` and update your state in `oninput`, which works the same way. Update the state synchronously in the handler, because the control reverts to whatever the state holds once the handler returns. A `textfield` with no `value` keeps whatever the user types.

## Text fields and keyboards

- `keyboard` picks the keyboard, such as `email`, `number`, `decimal`, `phone`, or `url`.
- `autocomplete` tells the system what the field holds, such as `email`, `username`, `current-password`, `new-password`, or `one-time-code`, so it can offer autofill and saved passwords.
- `submitlabel` sets the label on the Return key, such as `next`, `done`, `go`, or `send`, and `onsubmit` runs when the user presses it.
- `autocapitalize` and `autocorrect` turn off capitalization and autocorrection, which you'll want for email addresses and user names.
- `debounce` waits until the user stops typing before `oninput` runs, which helps when each change starts a search.
- `axis="vertical"` lets a field grow as the user types more lines, and `textarea` edits longer text.
- A `securefield` hides what the user types.

## Numbers and dates

A `textfield` with a `format` edits a number: `format="integer"`, `format="percent"`, or `format={{ currency: "EUR" }}`. Its value is a number, or `null` when the field is empty, and it changes when the user presses Return or leaves the field. The field reads and shows numbers in the user's locale, so `1.234,5` is a number in German. When the text isn't a number, such as `12abc`, the field shows its last number again and runs `onreject` with the text, so you can tell the user what went wrong. `bind:value` works on it as on any field.

`format="url"` and `format="name"` work the same way for web addresses and people's names. A `url` field's value is the full address as a string, and when the user leaves out the scheme, the field adds `https://`, so `example.com` becomes `https://example.com`. A `name` field's value is an object with the parts of the name, such as `{ givenName: "Grace", familyName: "Hopper" }`, read in the user's locale. Both fields pick a fitting keyboard and capitalization, which `keyboard`, `autocapitalize`, and `autocorrect` still override.

A `stepper` and a `slider` edit numbers with buttons and a track, and a `datepicker` picks a date, a time, or both. A `datepicker` without a `value` shows the date and time when it appeared, and `onchange` runs only once the user picks a date.

## Moving focus

`ref()` gives you an element's methods, so `field.focus()` moves the cursor to a field and `field.blur()` hides the keyboard. Calling `focus()` in the previous field's `onsubmit`, as in the form above, lets the user move from field to field with the Return key. To track focus in your state instead, use `bind:focused`: it becomes true when the field gains focus and false when it loses it, and setting it moves focus to the field or away from it.

To add a Done button above the keyboard, set `donelabel` on the field, such as `donelabel="Done"`. The button, which shows only while that field has focus, hides the keyboard when tapped. For other buttons above the keyboard, put an `sn-toolbar` with `placement="keyboard"` on the screen. To let the user hide the keyboard by scrolling, set `scrolldismisseskeyboard="interactively"` on the `formview`.

## Validation

Keep validation in `$derived` state, as `valid` is in the form above, and pass it to `disabled` on the submit button. Show messages next to the field they're about, with a `txt` in the same section or in the section's `footer`. Because elements are controlled, you can also reject input as the user types: `oninput={(value) => (code = value.replace(/\D/g, "").slice(0, 6))}` keeps a field to six digits, and the field shows the cleaned-up text.

To validate against a schema, use Superforms with a schema library such as zod, as [Superforms and zod](libraries.md#superforms-and-zod) shows. `superForm` checks each field as the user types, and `validateForm()` checks them all before you send the data.

## Saving the form

To keep a draft when the user leaves the app, store it with `restorable` from `@sveltenative/swiftui/app`, which saves to `localStorage` whenever the value changes. To send the form, call `fetch` from the submit button's `onclick`. [Loading data](loading-data.md) shows how to show progress and errors while the request runs.
