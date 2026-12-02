# Notes

This is an offline notes app with a searchable list, an editor, and local persistence, and it has two screens: Notes and Editor. Nothing here touches the network, so the app works the same with no connection.

## Fixtures

On a fresh install, the seed notes appear in this order:

0. "Groceries", body "Oats, lemons, rice."
1. "Trip ideas", body "Lisbon in May, maybe Porto."
2. "Reading", body "Finish the Svelte chapter."

New notes go to the top of the list, and a note keeps its position when you edit it. A note with an empty title shows "Untitled note" in the list.

Notes are saved locally and survive relaunches.

## Identifiers

- `notes.add`: opens the Editor for a new note.
- `notes.search`: the search field, which filters notes whose title or body contains the text, ignoring case.
- `notes.row.<pos>`: the row at display position `pos`, which is a button.
- `notes.row.<pos>.title`: the title of the row at display position `pos`.
- `notes.title`, `notes.body`: the title field and the multiline body field in the Editor.
- `notes.delete`: deletes the open note and returns to the list.
- `notes.done`: returns to the list and keeps the note.

## Acceptance tests

**NOTES-1: seed notes.** After you launch the app, `notes.row.0.title` reads "Groceries" and `notes.row.2.title` reads "Reading"; `notes.row.3` doesn't exist.

**NOTES-2: adding a note.** Tap `notes.add`, type "Weekend plan" into `notes.title`, and type "Hike the ridge trail." into `notes.body`, then tap `notes.done` and check that `notes.row.0.title` reads "Weekend plan" and `notes.row.3.title` reads "Reading".

**NOTES-3: search.** Type "lemons" into `notes.search`; `notes.row.0.title` then reads "Groceries" and `notes.row.1` doesn't exist.

**NOTES-4: edits persist.** Open `notes.row.1`, replace its title with "Trip ideas 2026", and tap `notes.done`. Terminate the app, then relaunch it without `-benchReset` and check that `notes.row.1.title` reads "Trip ideas 2026".

**NOTES-5: deleting persists.** Open `notes.row.2`, tap `notes.delete`, and check that `notes.row.2` doesn't exist; after you relaunch without `-benchReset`, `notes.row.2` still doesn't exist.

**NOTES-6: untitled notes.** Tap `notes.add`, type "Scratch" into `notes.body` and leave the title empty, then tap `notes.done` and check that `notes.row.0.title` reads "Untitled note".
