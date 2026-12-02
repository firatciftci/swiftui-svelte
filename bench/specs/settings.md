# Settings

The app has two screens, Settings and About; Settings is a list with a profile name, notification switches, an appearance choice, a text size stepper, and a sign-out row, with every value on it persisting across launches.

## Fixtures

The seed values are:

- Name: "Sam Rivera".
- Notifications: on.
- Weekly digest: off.
- Theme: System.
- The text size is 3, on a scale from 1 to 5.
- Account state: "Signed in".
- Version: "Version 1.0 (1)".

## Identifiers

- `settings.name`: the name text field.
- `settings.notifications`: the notifications switch.
- `settings.digest`: the weekly digest switch.
- `settings.theme.system`, `settings.theme.light`, and `settings.theme.dark` are the theme buttons, and exactly one is selected.
- `settings.theme.value` shows the current theme name, which is "System", "Light", or "Dark".
- `settings.textsize.increment` and `settings.textsize.decrement` are the stepper buttons, which stop the value at 1 and 5.
- `settings.textsize.value`: the current size, as a number.
- `settings.signout`: the sign-out row, which asks for confirmation.
- `settings.signout.confirm`, `settings.signout.cancel`: the confirmation buttons.
- `settings.account.state`: "Signed in" or "Signed out".
- `settings.about`: the row that opens the About screen.
- `settings.about.version`: the version text on the About screen.
- `settings.about.close`: returns to the Settings screen.

## Acceptance tests

**SETTINGS-1: defaults.** `settings.name` reads "Sam Rivera", `settings.notifications` is on, `settings.digest` is off, `settings.theme.value` reads "System", and `settings.textsize.value` reads "3".

**SETTINGS-2: switches.** Tap `settings.notifications` to turn it off, then tap `settings.digest` to turn it on.

**SETTINGS-3: theme.** Tapping `settings.theme.dark` changes `settings.theme.value` to "Dark", with `settings.theme.dark` selected.

**SETTINGS-4: text size limits.** Tap `settings.textsize.increment` twice, until `settings.textsize.value` reads "5"; one more tap leaves the value at "5".

**SETTINGS-5: persistence.** Replace the text in `settings.name` with "Jordan Lee", turn notifications off, and tap `settings.theme.dark`. After you terminate the app and relaunch it without `-benchReset`, `settings.name` reads "Jordan Lee", `settings.notifications` is off, and `settings.theme.value` reads "Dark".

**SETTINGS-6: sign out.** Tap `settings.signout` and then `settings.signout.cancel`, and `settings.account.state` reads "Signed in"; tap `settings.signout` and then `settings.signout.confirm`, and `settings.account.state` reads "Signed out".

**SETTINGS-7: About.** After tapping `settings.about`, `settings.about.version` reads "Version 1.0 (1)", and after tapping `settings.about.close`, `settings.name` exists again.
