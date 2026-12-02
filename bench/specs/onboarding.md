# Onboarding

The app has two screens: Onboarding, which holds three swipeable pages that introduce the app, and Home, which comes after them. Finishing or skipping the pages marks onboarding as complete, and a later launch opens Home directly.

## Fixtures

The three pages have these titles, in order:

0. "Track your week"
1. "Share with your team"
2. "Ready when you are"

## Identifiers

- `onboarding.pager` is the container that holds the pages, where a swipe left moves to the next page and a swipe right moves back.
- `onboarding.page.<i>.title`: the title of page `i`.
- `onboarding.progress` shows "1 of 3", "2 of 3", or "3 of 3".
- `onboarding.next` moves to the next page and exists on pages 0 and 1 only.
- `onboarding.skip`, which exists on pages 0 and 1 only, marks onboarding complete and opens Home.
- `onboarding.start`, which exists on page 2 only, marks onboarding complete and opens Home.
- `onboarding.home.title`: the Home title.
- On Home, `onboarding.restart` opens the pages again from page 0.

## Acceptance tests

**ONBOARDING-1: the first page.** After you launch the app, check that the first page shows `onboarding.page.0.title` as "Track your week" and `onboarding.progress` as "1 of 3".

**ONBOARDING-2: moving between pages.** Tap `onboarding.next` to go to the next page, where `onboarding.page.1.title` should read "Share with your team" and `onboarding.progress` should read "2 of 3", then swipe left on `onboarding.pager` and check that `onboarding.page.2.title` reads "Ready when you are".

**ONBOARDING-3: the last page.** On page 2, check that `onboarding.start` exists and `onboarding.next` doesn't.

**ONBOARDING-4: skipping.** On page 0, tap `onboarding.skip` to skip the pages, after which `onboarding.home.title` should read "Welcome home".

**ONBOARDING-5: completion persists.** Tap `onboarding.start`, then terminate the app and relaunch it without `-benchReset`; on that launch, `onboarding.home.title` should exist without showing any page.

**ONBOARDING-6: restarting.** From Home, tapping `onboarding.restart` opens the pages again, and `onboarding.page.0.title` should read "Track your week".
