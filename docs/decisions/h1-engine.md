# H1: JavaScript engine on iOS

## Decision

JavaScriptCore stays the default engine, while Hermes ships as the opt-in `Hermes` package trait, and Hermes builds load the bytecode bundle (`app.hbc`) that the Vite plugin compiles when you set its `hermes` option.

The engine layer that lets the host run on either engine adds no cost that we can measure on JavaScriptCore, while Hermes bytecode halves startup and cuts the cost of most row updates, but it makes keyed reorders three to seven times more expensive, and Dexie can't run on it, so we don't make it the default yet.

## Method

We counted the CPU instructions that the process retires, through `proc_pid_rusage` (`RUSAGE_INFO_V6`), which is the same counter the H0 benchmark uses. Counts stay within about 1% under load, which is why they compare more reliably than wall-clock times.

The benchmark mounts the `Table` fixture and runs each row operation on 1,000 rows through the full bridge, from Svelte updates through the renderer serializing the batch to the Swift store applying it. Each operation runs cold and then warm, and the whole run repeats five times in fresh runtimes, with the first run dropped and the median reported. It ran as a release build of the Swift tests (`swift test -c release`) with `JSC_useJIT=0` on an Apple M5 Pro with macOS 27.2.1 and Swift 6.4.2, where each count varied by less than 3% across runs.

- **Before** is `main`, which calls JavaScriptCore directly.
- **After** is this change on JavaScriptCore, where every value goes through the engine protocols.
- **Hermes** is this change on Hermes 260318099.0.8, loading bytecode compiled by `hermesc -O`.

## Results

Millions of instructions, median of four runs.

| Operation                    | Before (JSC) | After (JSC) | Hermes bytecode |
| ---------------------------- | -----------: | ----------: | --------------: |
| Start a runtime and mount    |        139.2 |       138.7 |            70.9 |
| Create 1,000 rows, cold      |        998.9 |       998.4 |           915.2 |
| Create 1,000 rows, warm      |        991.8 |       993.6 |           909.6 |
| Update every tenth row, warm |         23.8 |        23.7 |            19.1 |
| Swap two rows, warm          |         54.0 |        54.0 |           383.2 |
| Reverse the rows, warm       |        115.7 |       115.8 |           435.9 |
| Clear the rows, warm         |         91.5 |        91.4 |            70.3 |

Boxing JavaScriptCore values behind the engine protocols costs nothing that shows up here, because every difference between before and after falls within the run-to-run spread.

On Hermes, startup costs half as much, creating rows costs 8% less, and updating and clearing rows cost 20 to 25% less, while swapping costs about seven times as much and reversing about four times as much, which leaves keyed reorders as the cost to fix before Hermes can become the default.

## Compatibility

- Hermes lacks some APIs that JavaScriptCore has, so Hermes builds add `Array.prototype.toSorted`, a `console` object, and lowered async generators, and they replace Hermes's partial `TextDecoder`, `atob`, and `btoa`, while JavaScriptCore builds don't include any of this.
- Hermes has no resizable `ArrayBuffer`s.
- Dexie fails on Hermes, because Hermes's `await` calls `Promise.prototype.then`, which Dexie patches, so Dexie loses its transaction zone and throws `PrematureCommitError`, while idb and idb-keyval work.
