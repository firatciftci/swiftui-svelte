import { mountApp } from "@sveltenative/swiftui";
import Clock from "./Clock.svelte";
import Dark from "./Dark.svelte";
import Direction from "./Direction.svelte";
import Random from "./Random.svelte";
import Screen from "./Screen.svelte";
import Stored from "./Stored.svelte";
import Tabs from "./Tabs.svelte";
import Viewport from "./Viewport.svelte";

mountApp({
  default: Screen,
  Clock,
  Dark,
  Direction,
  Random,
  Stored,
  Tabs,
  Viewport,
});
