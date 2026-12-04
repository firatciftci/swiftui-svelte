# Media

This app has a Gallery screen with a photo grid, and a Viewer screen, which shows one photo at a time with a caption, next and previous buttons, and a play and pause control.

## Fixtures

There are 12 bundled photos, `bench/fixtures/media/photo-01.png` through `photo-12.png`, each 600 by 400 pixels, and photo `i` has the caption `CAPTIONS[i]`, with photos numbered from 0:

0. Harbor at dawn
1. Market stalls
2. Bridge in the rain
3. Mountain trail
4. Night train
5. Orchard in bloom
6. Lighthouse point
7. Old town square
8. Frozen lake
9. Desert road
10. Seaside cafe
11. Forest creek

## Identifiers

- `media.photo.<i>`: the grid item for photo `i`, where tapping it opens the viewer on that photo.
- `media.viewer.image`: the photo in the viewer.
- `media.viewer.caption`: the caption.
- `media.viewer.position`: the position, such as "3 of 12".
- `media.viewer.previous`, `media.viewer.next`: move one photo back or forward; the move wraps around at either end.
- `media.viewer.play`: the button that starts or pauses the slideshow.
- `media.viewer.state`: "Playing" or "Paused".
- `media.viewer.close`: returns to the gallery.

While playing, the slideshow advances one photo every two seconds; the tests never depend on that timing.

## Acceptance tests

**MEDIA-1: the gallery.** `media.photo.0` and `media.photo.11` exist.

**MEDIA-2: opening a photo.** Tap `media.photo.2`, then check that `media.viewer.caption` reads "Bridge in the rain" and `media.viewer.position` reads "3 of 12".

**MEDIA-3: next wraps around.** Open `media.photo.11` and tap `media.viewer.next`, after which `media.viewer.caption` should read "Harbor at dawn" and `media.viewer.position` should read "1 of 12".

**MEDIA-4: previous wraps around.** Open `media.photo.0` and tap `media.viewer.previous`; then `media.viewer.position` should read "12 of 12".

**MEDIA-5: play and pause.** Open `media.photo.0` and check that `media.viewer.state` reads "Paused". Tap `media.viewer.play` and it should read "Playing"; tap `media.viewer.play` again and it should read "Paused".

**MEDIA-6: closing.** Open `media.photo.5`, tap `media.viewer.close`, and check that `media.photo.5` exists in the gallery again.
