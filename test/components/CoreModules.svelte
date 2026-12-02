<script lang="ts">
  import type { Attachment } from "svelte/attachments";
  import { createAttachmentKey, fromAction } from "svelte/attachments";
  import { cubicOut } from "svelte/easing";
  import { on } from "svelte/events";
  import { Spring, Tween } from "svelte/motion";
  import { createSubscriber, MediaQuery, SvelteURL } from "svelte/reactivity";
  import { derived, get, writable } from "svelte/store";

  const tween = new Tween(0, { duration: 40, easing: cubicOut });
  const spring = new Spring(0, { stiffness: 0.3, damping: 0.9 });
  tween.target = 100;
  spring.target = 100;

  const count = writable(1);
  const doubled = derived(count, (value) => value * 2);
  count.update((value) => value + 2);

  let globalEvents = $state(0);
  $effect(() => on(globalThis, "probe", () => (globalEvents += 1)));

  let nodeClicks = $state(0);
  const clicks: Attachment = (node) =>
    on(node, "click", () => (nodeClicks += 1));

  let action = $state("");
  function label(_node: unknown, text: string): { destroy: () => void } {
    action = text;
    return { destroy: () => (action = "") };
  }

  let keyed = $state(false);
  const key = createAttachmentKey();
  const spread = {
    [key]: () => {
      keyed = true;
    },
  };

  const wide = new MediaQuery("(min-width: 600px)");
  const url = new SvelteURL("https://svelte.dev/a?b=1");
  url.searchParams.set("b", "2");

  let ticks = 0;
  const subscribe = createSubscriber((update) => {
    const timer = setInterval(() => {
      ticks += 1;
      update();
    }, 5);
    return () => clearInterval(timer);
  });
  const ticker = {
    get value() {
      subscribe();
      return ticks;
    },
  };
</script>

<p>{tween.current === 100 ? "tween settled" : "tween moving"}</p>
<p
  >{Math.abs(spring.current - 100) < 0.01
    ? "spring settled"
    : "spring moving"}</p
>
<p>store {get(count)} {$doubled}</p>
<p>global {globalEvents}</p>
<button {@attach clicks}>clicks {nodeClicks}</button>
<p {@attach fromAction(label, () => "labeled")}>action {action}</p>
<p {...spread}>keyed {keyed}</p>
<p>wide {wide.current === matchMedia("(min-width: 600px)").matches}</p>
<p>url {url.href}</p>
<p>ticks {ticker.value >= 3 ? "running" : "waiting"}</p>
