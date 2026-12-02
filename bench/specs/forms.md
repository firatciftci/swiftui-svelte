# Forms

The app has a sign-up form with a name, an email address, a password, a plan picker, and a newsletter switch, followed by a confirmation screen, and the app has two screens: Sign up and Done.

## Fixtures

The plan defaults to Free and the newsletter to off, and there are three plans in total: Free, Pro, and Team.

## Validation

Validation first runs when the user taps the submit button, and after that first attempt each field checks itself again on every edit.

- Name: required, with the error "Enter your name."
- Email: must match `^[^@\s]+@[^@\s]+\.[^@\s]+$`, with the error "Enter an email address like name@example.com."
- Password: at least 8 characters, with the error "Use at least 8 characters."

If any field is invalid, the form stays on screen and shows the errors; if all fields are valid, the app opens the Done screen.

## Identifiers

- `forms.name`, `forms.email`, and `forms.password` are the text fields, and the password field hides its text.
- `forms.name.error`, `forms.email.error`, and `forms.password.error` are the error texts for each field; each one exists only while its field is invalid.
- `forms.plan.free`, `forms.plan.pro`, and `forms.plan.team` are the plan buttons, and exactly one is selected.
- `forms.summary` is the plan and newsletter summary on the Sign up screen, such as "Plan: Free. Newsletter: off."
- `forms.newsletter`: the newsletter switch.
- `forms.submit` is the submit button, and it stays enabled so that an invalid form can show its errors.
- `forms.done.title`: "Welcome, <name>!".
- `forms.done.summary` reads "Plan: <plan>. Newsletter: <on or off>."
- `forms.done.edit` returns to the Sign up screen with its values kept.

## Acceptance tests

**FORMS-1: empty submit.** Launch the app and tap `forms.submit`, then check that `forms.name.error` reads "Enter your name.", `forms.email.error` reads "Enter an email address like name@example.com.", and `forms.password.error` reads "Use at least 8 characters.", and that `forms.done.title` doesn't exist.

**FORMS-2: email format.** Type "ada@example" into `forms.email`, tap `forms.submit`, check that `forms.email.error` exists, and then replace the text with "ada@example.com", after which `forms.email.error` no longer exists.

**FORMS-3: password length.** Type "1234567" into `forms.password` and tap `forms.submit`, then check that `forms.password.error` exists; once you type an eighth character, it no longer does.

**FORMS-4: a complete sign-up.** Type "Ada Okafor" into `forms.name`, "ada@example.com" into `forms.email`, and "correct-horse" into `forms.password`, tap `forms.plan.pro`, `forms.newsletter`, and then `forms.submit`, and check that `forms.done.title` reads "Welcome, Ada Okafor!" and `forms.done.summary` reads "Plan: Pro. Newsletter: on.".

**FORMS-5: editing after done.** From the Done screen, tap `forms.done.edit`, and check that `forms.name` reads "Ada Okafor", `forms.summary` reads "Plan: Pro. Newsletter: on.", and `forms.plan.pro` is still selected.

**FORMS-6: defaults.** Launch the app and check that `forms.summary` reads "Plan: Free. Newsletter: off.", with `forms.plan.free` selected and `forms.newsletter` off.
