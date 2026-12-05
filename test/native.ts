import { flushSync } from "svelte";
import { mountApp } from "@sveltenative/core";
import Anchored from "./components/Anchored.svelte";
import * as bench from "./components/bench.svelte.ts";
import CoreModules from "./components/CoreModules.svelte";
import Counter from "./components/Counter.svelte";
import Greeting from "./components/Greeting.svelte";
import SignalCard from "./components/signals/Card.svelte";
import SignalEvents from "./components/signals/Events.svelte";
import SignalLive from "./components/signals/Live.svelte";
import SyncCells from "./components/SyncCells.svelte";
import Table from "./components/Table.svelte";
import Tally from "./components/Tally.svelte";

mountApp({
  Anchored,
  CoreModules,
  Counter,
  Greeting,
  SignalCard,
  SignalEvents,
  SignalLive,
  SyncCells,
  Table,
  Tally,
});

Object.assign(globalThis, {
  __bench: (name: keyof typeof bench, count: number) => {
    const operation = bench[name];
    if (typeof operation === "function") flushSync(() => operation(count));
  },
});
