# Svelte versions

Svelte Native renders through Svelte's [custom renderer API](https://svelte.dev/docs/svelte/custom-renderers), which is experimental. Svelte's docs say it may change before the experimental flag is removed, including in a minor release. Svelte Native supports specific Svelte versions. This is how they're tested and what happens when the API changes.

## Supported versions

Each release of Svelte Native accepts only the Svelte versions it was tested with. The current range is `~5.59.0`. Package managers report a Svelte outside it as a peer dependency conflict: npm stops the install, and pnpm warns.

CI runs the type check and the tests on every push with Svelte 5.59.0, the first release with the custom renderer API, and with the newest 5.59 release.

## Testing upcoming releases

A daily workflow runs the type check and the tests against Svelte's main branch, against `svelte@latest`, and against `svelte@next` when it's newer than `latest`. When one of them fails, it opens an issue labeled `svelte-main`, `svelte-latest`, or `svelte-next`, or comments on the open one, so a break shows up before the Svelte release that contains it.

## When a new Svelte release comes out

A new Svelte minor joins the range in a Svelte Native release once the daily run and the full test suite pass with it. Until then, keep your app on a Svelte version in the range.

## When the API changes

If a Svelte release changes the custom renderer API, the Svelte Native release that adopts the change requires that Svelte release, and its release notes say so. Update Svelte and Svelte Native together. Older Svelte Native releases keep working with the Svelte versions they list.

When Svelte removes the experimental flag and the API is stable, the range opens to every later Svelte 5 release. If Svelte drops the API instead, Svelte Native stays on the last Svelte release that has it, and its README says so.
