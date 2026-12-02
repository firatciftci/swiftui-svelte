# Feed

This app shows a scrolling list of posts, with like buttons, a load-more button, and a detail screen for each post, across two screens: Feed and Post.

## Fixtures

There are 40 posts, numbered 0 to 39, and post `i` has these values:

- Author: `AUTHORS[i % 8]`, where `AUTHORS` is Ada Okafor, Ben Lindqvist, Chen Wei, Dana Reyes, Eli Haddad, Fatima Noor, Gus Brandt, and Hana Sato.
- Body: `BODIES[i % 5]`, where `BODIES` is "Morning walk along the river.", "Finally finished the reading list.", "Trying a new soup recipe tonight.", "The garden is starting to bloom.", and "Long train ride, short stories."
- Likes: `(i * 7) % 23`, with the post not liked yet.

The feed starts with posts 0 to 19, and the load-more button adds posts 20 to 39 and then disappears.

## Identifiers

- `feed.post.<i>.author`, `feed.post.<i>.body`, `feed.post.<i>.likes`: text for post `i` in the list, where the likes text is the number only.
- `feed.post.<i>.like`: the button that toggles the like and changes the likes count by one.
- `feed.post.<i>.open`: the button that opens the post's detail screen.
- `feed.more`: the load-more button, which doesn't exist once all 40 posts are loaded.
- `feed.detail.author`, `feed.detail.body`, `feed.detail.likes`: the detail screen's text, where the likes text is the number only.
- `feed.detail.close`: the button that returns to the feed.

## Acceptance tests

**FEED-1: the first page.** After launch, `feed.post.0.author` reads "Ada Okafor", `feed.post.19.author` exists, and `feed.post.20.open` doesn't exist.

**FEED-2: load more.** Once you tap `feed.more`, `feed.post.39.author` reads "Hana Sato", and `feed.more` doesn't exist.

**FEED-3: like toggle.** `feed.post.1.likes` reads "7"; after you tap `feed.post.1.like`, it reads "8", and a second tap brings it back to "7".

**FEED-4: post detail.** When you tap `feed.post.2.open`, `feed.detail.author` reads "Chen Wei", `feed.detail.body` reads "Trying a new soup recipe tonight.", and `feed.detail.likes` reads "14"; once you tap `feed.detail.close`, `feed.post.0.author` exists again.

**FEED-5: likes carry over.** When you tap `feed.post.1.like`, the count reads "8"; once you tap `feed.post.1.open`, `feed.detail.likes` reads "8", and once you tap `feed.detail.close`, `feed.post.1.likes` still reads "8".
