<script lang="ts">
  import { stats, withAnimation } from "@sveltenative/swiftui";
  import { announce, onBackground } from "@sveltenative/swiftui/app";
  import { env } from "@sveltenative/swiftui/env";
  import {
    files,
    isNativeError,
    nativeModule,
  } from "@sveltenative/swiftui/native";
  import LongList from "./LongList.svelte";
  import Mail from "./Mail.svelte";
  import Produce from "./Produce.svelte";
  import { theme } from "./theme.ts";

  let count = $state(0);
  let badgeHidden = $state(false);
  let seconds = $state(0);
  let name = $state("");
  let editingName = $state(false);
  let showSheet = $state(false);
  let celebrating = $state(false);
  let returns = $state(0);
  let stars = $state<number | null>(null);
  let fetchError = $state<string | null>(null);
  let refreshes = $state(0);
  let showsLayouts = $state(false);
  let showsAccessibility = $state(false);
  let showsLifecycle = $state(false);
  let showsEnvironment = $state(false);
  let showsGestures = $state(false);
  let lastGesture = $state("none yet");
  let cardOffset = $state({ x: 0, y: 0 });
  let cardScale = $state(1);
  let cardRotation = $state(0);
  let isPinched = false;
  let haptics = $state(0);
  let showsNative = $state(false);
  let longList: "sn-list" | "lazyvstack" | null = $state(null);
  let place = $state({
    latitude: 41.7886,
    longitude: -87.5987,
    name: "Chicago",
  });
  let mapCenter = $state("not reported yet");
  let photo = $state<string | null>(null);
  let cameraStatus = $state("");
  let savedNote = $state("");
  const camera = nativeModule("camera");

  function base64(bytes: Uint8Array): string {
    let text = "";
    for (let start = 0; start < bytes.length; start += 8192)
      text += String.fromCharCode(...bytes.subarray(start, start + 8192));
    return btoa(text);
  }

  async function takePhoto() {
    try {
      const taken = await camera.takePhoto(640);
      if (taken == null) return;
      photo = `data:image/jpeg;base64,${base64(taken.jpeg)}`;
      cameraStatus = `${taken.width} × ${taken.height}, ${taken.jpeg.byteLength} bytes`;
    } catch (error) {
      if (!isNativeError(error, "camera", "noCamera")) throw error;
      cameraStatus = "This device doesn't have a camera.";
    }
  }

  async function saveNote() {
    await files.writeText("notes/hello.txt", "Hello from Svelte");
    const text = await files.readText("notes/hello.txt");
    const names = await files.list("notes");
    savedNote = `${text ?? ""} (${names.join(", ")})`;
  }
  let showsTicker = $state(false);
  let ticks = $state(0);
  let tickerRuns = $state(0);
  let tickerStatus = $state("Not started yet");

  async function tick(signal: AbortSignal) {
    tickerRuns++;
    const run = tickerRuns;
    ticks = 0;
    while (!signal.aborted) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      if (!signal.aborted) ticks++;
    }
    tickerStatus = `Run ${run} stopped after ${ticks} ticks`;
  }
  let rating = $state(3);
  let showsContent = $state(false);
  let bells = $state(0);
  let imageFailed = $state(false);
  let carouselOffset = $state(0);
  let carouselWidth = $state(0);
  let ratioSize = $state({ width: 0, height: 0 });
  let showsInputs = $state(false);
  let repeats = $state(0);
  let isFavorite = $state(false);
  let email = $state("");
  let password = $state("");
  let price = $state<number | null>(null);
  let notes = $state("");
  let journal = $state("");
  let cappedVolume = $state(0.5);
  let cappedGuests = $state(2);
  let showsPickers = $state(false);
  let toppings = $state<Array<string | number>>(["cheese"]);
  let sides = $state<Array<string | number>>([]);
  let deliveryDays = $state<Array<string>>([]);
  let highlight = $state<`#${string}`>("#FF9500");
  let isPinned = $state(false);
  let sortOrder = $state<string | number>("name");
  let lastAction = $state<string | null>(null);
  let showsPresentations = $state(false);
  let showsCover = $state(false);
  let showsPopover = $state(false);
  let showsInspector = $state(false);
  let confirmsDeletion = $state(false);
  let deleted = $state(false);
  let showsShortSheet = $state(false);
  let showsNavigation = $state(false);
  let showsToolbars = $state(false);
  let showsMail = $state(false);
  let showsSearch = $state(false);
  let page = $state(1);
  let barAction = $state<string | null>(null);
  let hidesNavBar = $state(false);
  let hidesTabBar = $state(true);
  let hidesBackButton = $state(false);
  let colorsNavBar = $state(false);
  let slide = $state<string | number>("first");
  let soakStatus = $state("Not soaked");
  const diagnostics = nativeModule("diagnostics");

  const cards = [
    { value: "first", title: "First", color: "indigo" },
    { value: "second", title: "Second", color: "teal" },
    { value: "third", title: "Third", color: "orange" },
  ] as const;

  const swatches = [
    "red",
    "orange",
    "yellow",
    "green",
    "mint",
    "teal",
    "blue",
    "indigo",
    "purple",
    "pink",
  ] as const;

  async function loadStars(signal?: AbortSignal) {
    fetchError = null;
    try {
      const response = await fetch(
        "https://api.github.com/repos/sveltejs/svelte",
        { signal },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const repo: unknown = await response.json();
      if (
        typeof repo === "object" &&
        repo != null &&
        "stargazers_count" in repo
      ) {
        stars = Number(repo.stargazers_count);
      }
    } catch (error) {
      if (signal?.aborted === true) return;
      fetchError = error instanceof Error ? error.message : String(error);
    }
  }

  async function soak(rounds: number) {
    const wait = (ms: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, ms));
    const pushAndPop = async (count: number) => {
      for (let round = 0; round < count; round++) {
        showsSearch = true;
        await wait(600);
        showsSearch = false;
        await wait(600);
      }
    };
    const churn = () => {
      const garbage: Array<Array<number>> = [];
      for (let index = 0; index < 50; index++)
        garbage.push(new Array(10_000).fill(index));
      return garbage.length;
    };
    const sample = async (target = Infinity) => {
      let memory = Infinity;
      for (let pass = 0; pass < 20; pass++) {
        churn();
        __nativeGC();
        await wait(250);
        if (pass < 5) continue;
        memory = Math.min(memory, await diagnostics.memory());
        if (pass >= 9 && stats.live <= target) break;
      }
      return { nodes: __nativeStats().nodes, live: stats.live, memory };
    };
    const round = async (index: number) => {
      soakStatus = `Soaking: pushing and popping, round ${index} of 3`;
      await pushAndPop(rounds);
    };
    const measure = (index: number, target?: number) => {
      soakStatus = `Soaking: measuring memory after round ${index}`;
      return sample(target);
    };
    try {
      await round(1);
      const before = await measure(1);
      await round(2);
      const middle = await measure(2, before.live);
      await round(3);
      const after = await measure(3, before.live);
      soakStatus = [
        `Soaked twice, ${rounds} times each:`,
        `native ${before.nodes} → ${after.nodes},`,
        `js ${before.live} → ${after.live},`,
        `${before.memory.toFixed(1)} → ${middle.memory.toFixed(1)} → ${after.memory.toFixed(1)} MB`,
      ].join(" ");
    } catch (error) {
      soakStatus = `The soak stopped: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  async function refresh() {
    await Promise.all([
      loadStars(),
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
    refreshes++;
  }

  $effect(() => onBackground(() => returns++));

  $effect(() => {
    const interval = setInterval(() => seconds++, 1000);
    return () => clearInterval(interval);
  });
</script>

<sn-stack
  onpop={() => {
    showsToolbars = false;
    showsSearch = false;
    longList = null;
  }}
>
  <sn-screen title="Playground">
    <sn-list onrefresh={refresh}>
      <vstack alignment="leading" spacing={8}>
        <txt font="headline">Counter</txt>
        <hstack spacing={16}>
          <button onclick={() => withAnimation(() => count--, "bouncy")}>
            <sn-icon
              name="sf:minus.circle.fill"
              label="Decrease"
              font="title"
            />
          </button>
          <txt size={34} design="rounded" weight="heavy">{count}</txt>
          <button onclick={() => withAnimation(() => count++, "bouncy")}>
            <sn-icon name="sf:plus.circle.fill" label="Increase" font="title" />
          </button>
        </hstack>
        <progress value={Math.min(Math.max(count, 0), 10)} max={10} />
        <txt font="caption" color="secondary">Running for {seconds}s</txt>
        {#if returns > 0}
          <txt font="caption" color="secondary">
            {returns === 1
              ? "Welcome back. You've come back once."
              : `Welcome back. You've come back ${returns} times.`}
          </txt>
        {/if}
      </vstack>

      <vstack alignment="leading" spacing={8}>
        <textfield
          placeholder="Your name"
          debounce={150}
          bind:value={() => name, (value) => (name = value.slice(0, 12))}
          bind:focused={editingName}
        ></textfield>
        {#if editingName}
          <button variant="borderless" onclick={() => (editingName = false)}>
            Done editing
          </button>
        {/if}
        {#if name.trim() !== ""}
          <txt color="accent">Hello, {name.trim()}!</txt>
        {/if}
        {#if env.keyboardHeight > 0}
          <txt font="caption" color="secondary">
            Keyboard: {Math.round(env.keyboardHeight)} pt
          </txt>
        {/if}
      </vstack>

      <hstack spacing={12} ontask={(signal) => loadStars(signal)}>
        <asyncimage
          src="https://github.com/sveltejs.png"
          width={48}
          height={48}
          radius={10}
        >
          <overlay alignment="bottomTrailing">
            <sn-icon
              name="sf:checkmark.seal.fill"
              label="Verified"
              color="accent"
              background="white"
              radius={8}
            />
          </overlay>
        </asyncimage>
        <vstack alignment="leading" spacing={2}>
          <txt font="headline" selectable>sveltejs/svelte</txt>
          {#if fetchError != null}
            <txt font="caption" color="red" lines={2}>{fetchError}</txt>
          {:else if stars == null}
            <txt font="caption" color="secondary">Loading stars…</txt>
          {:else}
            <txt font="caption" color="secondary">
              {stars.toLocaleString()} stars on GitHub
            </txt>
          {/if}
          <txt testid="refreshes" font="caption2" color="secondary">
            {refreshes === 0
              ? "Pull down to refresh"
              : refreshes === 1
                ? "Refreshed once"
                : `Refreshed ${refreshes} times`}
          </txt>
        </vstack>
        <spacer />
        <button variant="borderless" onclick={() => loadStars()}>
          <sn-icon name="sf:arrow.clockwise" label="Refresh" />
        </button>
      </hstack>

      <button variant="automatic" onclick={() => (showSheet = true)}>
        Show a sheet
      </button>

      <disclosuregroup title="Layouts" bind:expanded={showsLayouts}>
        <lazyvgrid columns={[{ adaptive: 44 }]} spacing={8} padding={4}>
          {#each swatches as color, index (color)}
            <zstack width={44} height={44} background={color} radius={10}>
              <txt font="caption" weight="bold" color="white">{index + 1}</txt>
            </zstack>
          {/each}
        </lazyvgrid>
        <grid alignment="leading" hspacing={24} vspacing={6}>
          <gridrow>
            <txt weight="semibold">Eager</txt>
            <txt weight="semibold">Lazy</txt>
          </gridrow>
          <hr colspan={2} />
          <gridrow>
            <txt design="monospaced">vstack</txt>
            <txt design="monospaced">lazyvstack</txt>
          </gridrow>
          <gridrow>
            <txt design="monospaced">hstack</txt>
            <txt design="monospaced">lazyhstack</txt>
          </gridrow>
        </grid>
        <hstack spacing={8} testid="shapes">
          <roundedrectangle
            cornerradius={10}
            fill={{
              linear: ["#ff3e00", "orange"],
              start: "topLeading",
              end: "bottomTrailing",
            }}
            width={40}
            height={40}
          />
          <circleshape
            fill="mint"
            stroke="teal"
            linewidth={3}
            dash={[5, 3]}
            width={40}
            height={40}
          />
          <capsule
            fill="regularMaterial"
            stroke="separator"
            width={40}
            height={24}
          />
          <unevenroundedrectangle
            topleading={20}
            bottomtrailing={20}
            fill="hsl(260 80% 60%)"
            width={40}
            height={40}
          />
          <pathshape
            d="M12 21C5 16 2 12.5 2 8.5 2 5.4 4.4 3 7.5 3c1.8 0 3.5.9 4.5 2.3C13 3.9 14.7 3 16.5 3 19.6 3 22 5.4 22 8.5 22 12.5 19 16 12 21z"
            viewBox="0 0 24 24"
            fill="rgb(255 45 85)"
            width={40}
            height={40}
          />
          <pathshape
            d="M12 12V2a10 10 0 1 1-10 10z"
            viewBox="0 0 24 24"
            fill={{ angular: ["blue", "purple", "blue"] }}
            width={40}
            height={40}
          />
        </hstack>
        <hstack spacing={20} testid="transforms" padding={{ vertical: 6 }}>
          <txt
            background="orange"
            color="white"
            padding={{ horizontal: 10, vertical: 4 }}
            radius={6}
            rotation={-8}>Tilted</txt
          >
          <txt
            background="teal"
            color="white"
            padding={{ horizontal: 10, vertical: 4 }}
            radius={6}
            scale={1.2}>Scaled</txt
          >
          <txt
            background="indigo"
            color="white"
            padding={{ horizontal: 10, vertical: 4 }}
            radius={6}
            offset={{ y: -6 }}>Raised</txt
          >
        </hstack>
        <rectangle
          fill={{ linear: ["mint", "teal"], start: "leading", end: "trailing" }}
          aspectratio={4}
          maxwidth="infinity"
          radius={8}
          onresize={(size) => (ratioSize = size)}
        />
        <txt font="caption" color="secondary" testid="ratio"
          >{Math.round(ratioSize.width)} × {Math.round(ratioSize.height)} pt at 4:1</txt
        >
        <hstack spacing={14} padding={{ vertical: 6 }}>
          <txt
            background="white"
            color="black"
            padding={{ horizontal: 10, vertical: 6 }}
            clipshape="capsule"
            shadow={{ radius: 6, y: 3 }}>Shadow</txt
          >
          <txt
            padding={{ horizontal: 10, vertical: 6 }}
            border={{ color: "blue", width: 2 }}>Bordered</txt
          >
          <circleshape fill="pink" width={24} height={24} blur={3} />
          <rectangle
            fill={{ linear: ["red", "purple"], start: "top", end: "bottom" }}
            width={32}
            height={32}
          >
            <maskview><sn-icon name="sf:heart.fill" size={28} /></maskview>
          </rectangle>
        </hstack>
        <hstack spacing={12}>
          <toggle
            checked={badgeHidden}
            onchange={(next) => (badgeHidden = next)}>Hide the badge</toggle
          >
          <txt
            testid="badge"
            hidden={badgeHidden}
            background="red"
            color="white"
            padding={{ horizontal: 8, vertical: 2 }}
            clipshape="capsule">Badge</txt
          >
        </hstack>
        <button disabled testid="disabled-button">Disabled</button>
        <scrollview
          height={110}
          testid="inset-scroll"
          background="#8E8E9314"
          radius={10}
        >
          <vstack
            alignment="leading"
            spacing={8}
            padding={10}
            maxwidth="infinity"
            framealignment="leading"
          >
            {#each [1, 2, 3, 4, 5, 6] as row (row)}
              <txt>Row {row}</txt>
            {/each}
          </vstack>
          <safeareainset edge="bottom">
            <txt
              testid="inset-footer"
              maxwidth="infinity"
              padding={6}
              background="thinMaterial">Pinned below the rows</txt
            >
          </safeareainset>
        </scrollview>
        <scrollview
          axes="horizontal"
          snap="view"
          indicators={false}
          onscroll={(scroll) => (carouselOffset = Math.round(scroll.x))}
          onresize={(size) => (carouselWidth = Math.round(size.width))}
        >
          <hstack spacing={12}>
            {#each swatches as color, index (color)}
              <zstack width={140} height={72} background={color} radius={12}>
                <txt weight="bold" color="white">Card {index + 1}</txt>
              </zstack>
            {/each}
          </hstack>
        </scrollview>
        <txt font="caption" color="secondary">
          Scrolled {carouselOffset} pt across a {carouselWidth} pt carousel
        </txt>
        <viewthatfits axes="horizontal">
          <txt lines={1}
            >This whole sentence shows when it fits on one line.</txt
          >
          <txt lines={1}>A shorter fallback</txt>
        </viewthatfits>
        <groupbox title="GroupBox">
          <txt>Content inside a GroupBox.</txt>
        </groupbox>
      </disclosuregroup>

      <disclosuregroup title="Content" bind:expanded={showsContent}>
        <hstack spacing={16}>
          <imageview
            name="Logo"
            fit="fit"
            width={40}
            height={40}
            label="Svelte Native logo"
          />
          <imageview
            file="logo-mono.png"
            fit="fit"
            width={40}
            height={40}
            decorative
          />
          <sn-icon
            name="sf:wifi"
            value={0.5}
            font="title"
            label="Wi-Fi at half strength"
          />
          <sn-icon
            name="sf:heart"
            variant="circle fill"
            rendering="palette"
            colors={["white", "pink"]}
            font="title"
          />
          <sn-icon
            name="sf:bell"
            effect="bounce"
            trigger={bells}
            font="title"
            label="Bell"
          />
          <sn-icon
            name="sf:waveform"
            effect="variableColor"
            font="title"
            color="accent"
          />
        </hstack>
        <button variant="borderless" onclick={() => bells++}
          >Ring the bell</button
        >
        <sn-label title="Inbox" symbol="tray.fill" />
        <linkview href="https://svelte.dev">Svelte docs</linkview>
        <sn-share
          item="https://github.com/sveltenative/sveltenative"
          subject="Svelte Native"
          title="Share this project"
        />
        <hstack spacing={12}>
          <asyncimage
            src="https://github.com/sveltenative-missing-user-0000.png"
            width={40}
            height={40}
            onerror={() => (imageFailed = true)}
          >
            <failure>
              <sn-icon
                name="sf:photo.badge.exclamationmark"
                color="red"
                font="title"
                label="Image failed to load"
              />
            </failure>
          </asyncimage>
          {#if imageFailed}
            <txt font="caption" color="secondary">
              The image didn't load, so its failure view is showing.
            </txt>
          {/if}
        </hstack>
      </disclosuregroup>

      <disclosuregroup title="Inputs" bind:expanded={showsInputs}>
        <hstack spacing={12}>
          <button variant="glass">Glass</button>
          <button variant="glassProminent" bordershape="capsule">
            Prominent glass
          </button>
          <button
            variant="bordered"
            bordershape="circle"
            controlsize="large"
            testid="favorite-shape"
          >
            <sn-icon name="sf:heart.fill" label="Heart" />
          </button>
        </hstack>
        <hstack spacing={12}>
          <button variant="bordered" repeat onclick={() => repeats++}>
            Hold to repeat
          </button>
          <txt testid="repeats" color="secondary">Repeated {repeats} times</txt>
        </hstack>
        <toggle variant="button" bind:checked={isFavorite} testid="favorite">
          <sn-label
            title="Favorite"
            symbol={isFavorite ? "star.fill" : "star"}
          />
        </toggle>
        <textfield
          placeholder="Email"
          keyboard="email"
          contenttype="email"
          autocapitalize="never"
          autocorrect={false}
          submitlabel="next"
          bind:value={email}
          testid="email"
        ></textfield>
        <securefield
          placeholder="Password"
          contenttype="password"
          submitlabel="done"
          bind:value={password}
          testid="password"
        ></securefield>
        <textfield
          placeholder="Price"
          format={{ currency: "USD" }}
          submitlabel="done"
          bind:value={price}
          testid="price"
        ></textfield>
        <txt testid="price-value" color="secondary">
          {price == null ? "No price" : `Price: ${price}`}
        </txt>
        <textfield
          placeholder="Notes, up to four lines"
          axis="vertical"
          lines={[2, 4]}
          bind:value={notes}
          testid="notes"
        ></textfield>
        <textarea height={80} bind:value={journal} testid="journal"></textarea>
        <txt testid="journal-count" font="caption" color="secondary">
          {journal.length} characters
        </txt>
        <txt font="headline">Limits</txt>
        <toggle checked={false} onchange={() => {}} testid="locked">
          Notifications (turn on in Settings)
        </toggle>
        <slider
          value={cappedVolume}
          oninput={(value) => (cappedVolume = Math.min(value, 0.8))}
          testid="capped-volume"
        >
          <txt>Volume, capped at 80%</txt>
        </slider>
        <txt testid="capped-volume-value" color="secondary">
          Volume {Math.round(cappedVolume * 100)}%
        </txt>
        <stepper
          value={cappedGuests}
          min={1}
          max={10}
          onchange={(value) => (cappedGuests = Math.min(value, 4))}
          testid="capped-guests"
        >
          <txt>{cappedGuests} guests, up to 4</txt>
        </stepper>
      </disclosuregroup>

      <disclosuregroup title="Pickers and menus" bind:expanded={showsPickers}>
        <picker
          multiple
          label="Toppings"
          variant="navigation"
          bind:value={toppings}
        >
          <choice value="cheese">Cheese</choice>
          <choice value="olives">Olives</choice>
          <choice value="peppers">Peppers</choice>
          <choice value="mushrooms">Mushrooms</choice>
        </picker>
        <picker multiple label="Sides" variant="menu" bind:value={sides}>
          <choice value="fries">Fries</choice>
          <choice value="salad">Salad</choice>
          <choice value="soup">Soup</choice>
        </picker>
        <colorpicker bind:value={highlight} supportsopacity={false}>
          <sn-label title="Highlight color" symbol="paintpalette" />
        </colorpicker>
        <hstack spacing={8}>
          <circleshape fill={highlight} width={20} height={20} />
          <txt testid="highlight" font="caption" color="secondary"
            >{highlight}</txt
          >
        </hstack>
        <meter value={0.6} current="60%">
          <txt>Storage</txt>
        </meter>
        <hstack spacing={16}>
          <meter value={0.6} current="60%" variant="circular">
            <txt>Storage</txt>
          </meter>
          <meter value={0.25} variant="circularCapacity" tint="green">
            <txt>Storage</txt>
          </meter>
        </hstack>
        <labeledcontent title="Version" value="1.0.0" />
        <hstack spacing={16}>
          <sn-menu
            title="Actions"
            symbol="ellipsis.circle"
            testid="actions-menu"
          >
            <button onclick={() => (lastAction = "Copy")}>
              <sn-icon name="sf:doc.on.doc" /><txt>Copy</txt>
            </button>
            <button onclick={() => (lastAction = "Duplicate")}>Duplicate</button
            >
            <toggle checked={isPinned} onchange={(next) => (isPinned = next)}>
              Pin
            </toggle>
            <picker
              label="Sort by"
              value={sortOrder}
              onchange={(next) => (sortOrder = next)}
            >
              <choice value="name">Name</choice>
              <choice value="date">Date</choice>
            </picker>
            <sn-menu title="Share" symbol="square.and.arrow.up">
              <button onclick={() => (lastAction = "Message")}>Message</button>
              <button onclick={() => (lastAction = "Mail")}>Mail</button>
            </sn-menu>
            <hr />
            <sn-section>
              <button
                role="destructive"
                onclick={() => (lastAction = "Delete")}
              >
                Delete
              </button>
            </sn-section>
          </sn-menu>
          <sn-menu
            title="Add"
            symbol="plus"
            onprimaryaction={() => (lastAction = "Add")}
          >
            <button onclick={() => (lastAction = "Photo")}>Photo</button>
            <button onclick={() => (lastAction = "File")}>File</button>
          </sn-menu>
        </hstack>
        <txt testid="last-action" font="caption" color="secondary">
          {lastAction == null ? "No action yet" : `Last action: ${lastAction}`}
        </txt>
        <sn-date-picker bind:value={deliveryDays}>
          <txt>Delivery days</txt>
        </sn-date-picker>
        <txt testid="delivery-days" font="caption" color="secondary">
          {deliveryDays.length}
          {deliveryDays.length === 1 ? "day" : "days"} picked
        </txt>
        <sn-empty
          title="No favorites"
          symbol="star"
          description="Tap the star on any item to keep it here."
        >
          <button variant="bordered">Browse items</button>
        </sn-empty>
      </disclosuregroup>

      <disclosuregroup title="Presentations" bind:expanded={showsPresentations}>
        <button onclick={() => (showsCover = true)}
          >Show a full-screen cover</button
        >
        <button onclick={() => (showsPopover = true)}>
          Show a popover
          <popover bind:presented={showsPopover} adaptation="popover">
            <txt padding width={260}>
              Popovers point at the button that opened them.
            </txt>
          </popover>
        </button>
        <button onclick={() => (showsInspector = true)}
          >Show the inspector</button
        >
        <button role="destructive" onclick={() => (confirmsDeletion = true)}>
          Delete all photos
          <confirmationdialog
            bind:presented={confirmsDeletion}
            title="Delete all photos?"
            titlevisibility="visible"
          >
            <txt>This can't be undone.</txt>
            <button role="destructive" onclick={() => (deleted = true)}
              >Delete</button
            >
            <button role="cancel">Cancel</button>
          </confirmationdialog>
        </button>
        {#if deleted}
          <txt font="caption" color="secondary">Photos deleted</txt>
        {/if}
        <button onclick={() => (showsShortSheet = true)}
          >Show a short sheet</button
        >

        <fullscreencover bind:presented={showsCover}>
          <vstack spacing={16} padding>
            <sn-icon name="sf:rectangle.inset.filled" font="largeTitle" />
            <txt font="title2" weight="semibold">A full-screen cover</txt>
            <txt color="secondary" alignment="center">
              It covers the whole screen and doesn't close with a swipe.
            </txt>
            <button variant="prominent" onclick={() => (showsCover = false)}>
              Close
            </button>
          </vstack>
        </fullscreencover>
        <sheet
          bind:presented={showsShortSheet}
          detents={[{ fraction: 0.25 }, "medium"]}
          dragindicator="visible"
          backgroundinteraction={{ fraction: 0.25 }}
        >
          <txt padding color="secondary">
            Drag the handle to resize this sheet. You can still use the list
            behind it.
          </txt>
        </sheet>
      </disclosuregroup>

      <disclosuregroup title="Navigation" bind:expanded={showsNavigation}>
        <button onclick={() => (showsToolbars = true)}>
          Open a screen with toolbars
        </button>
        <button onclick={() => (showsMail = true)}>Open a split view</button>
        <button onclick={() => (showsSearch = true)}
          >Open a search screen</button
        >
        <button onclick={() => soak(30)}>Push and pop a screen 30 times</button>
        <txt testid="soak" font="caption" color="secondary">{soakStatus}</txt>
        <button onclick={() => (longList = "sn-list")}
          >Open 10,000 rows in a list</button
        >
        <button onclick={() => (longList = "lazyvstack")}>
          Open 10,000 rows in a lazy stack
        </button>
        <fullscreencover bind:presented={showsMail}>
          <Mail onclose={() => (showsMail = false)} />
        </fullscreencover>
        <txt font="caption" color="secondary">Swipe between pages</txt>
        <sn-tabs
          bind:selection={slide}
          variant="page"
          indexdisplay="visible"
          height={140}
          testid="carousel"
        >
          {#each cards as card (card.value)}
            <sn-tab title={card.title} value={card.value}>
              <zstack>
                <roundedrectangle cornerradius={16} fill={card.color} />
                <txt font="title2" weight="semibold" color="white">
                  {card.title}
                </txt>
              </zstack>
            </sn-tab>
          {/each}
        </sn-tabs>
      </disclosuregroup>

      <disclosuregroup title="Accessibility" bind:expanded={showsAccessibility}>
        <hstack
          spacing={4}
          testid="rating"
          a11ychildren="ignore"
          a11ylabel="Rating"
          a11yvalue="{rating} of 5 stars"
          a11yhint="Swipe up or down to change the rating"
          a11yactions={["Clear rating", "Rate 5 stars"]}
          ona11yaction={(name) => (rating = name === "Clear rating" ? 0 : 5)}
          ona11yadjust={(direction) =>
            (rating = Math.min(
              5,
              Math.max(0, rating + (direction === "increment" ? 1 : -1)),
            ))}
        >
          {#each [1, 2, 3, 4, 5] as star (star)}
            <button
              variant="plain"
              onclick={() => (rating = star)}
              testid="star-{star}"
            >
              <sn-icon
                name={star <= rating ? "sf:star.fill" : "sf:star"}
                color="yellow"
              />
            </button>
          {/each}
        </hstack>
        <button onclick={() => announce(`Rated ${rating} of 5 stars`)}>
          Announce the rating
        </button>
        <vstack
          alignment="leading"
          spacing={6}
          testid="grouped"
          a11ychildren="contain"
          a11ylabel="Grouped controls"
        >
          <txt font="headline" a11yheading={2}>Grouped controls</txt>
          <hstack spacing={12}>
            <button variant="bordered" testid="grouped-first">First</button>
            <button variant="bordered" testid="grouped-second">Second</button>
          </hstack>
        </vstack>
      </disclosuregroup>

      <disclosuregroup title="Environment" bind:expanded={showsEnvironment}>
        <vstack
          colorscheme="dark"
          background="secondarySystemBackground"
          padding
          radius={12}
          maxwidth="infinity"
          testid="dark-card"
        >
          <txt color="primary">This card always uses dark mode</txt>
        </vstack>
        <hstack spacing={16}>
          <txt testid="regular-text">Regular text</txt>
          <txt dynamictypesize="accessibility2" testid="large-text"
            >Large text</txt
          >
        </hstack>
        <ios:glass-effect spacing={24}>
          <hstack spacing={24} padding={8}>
            <sn-icon
              name="sf:scribble.variable"
              font="title"
              width={64}
              height={64}
              glasseffect
            />
            <sn-icon
              name="sf:eraser.fill"
              testid="glass-eraser"
              font="title"
              width={64}
              height={64}
              glasseffect={{ tint: "blue", interactive: true }}
            />
            <sn-icon
              name="sf:paintbrush.fill"
              font="title"
              width={64}
              height={64}
              glasseffect={{ variant: "clear", shape: 16 }}
            />
          </hstack>
        </ios:glass-effect>
        <button
          sensoryfeedback="success"
          feedbacktrigger={haptics}
          onclick={() => haptics++}
        >
          Tap for a success haptic
        </button>
      </disclosuregroup>

      <disclosuregroup title="Gestures" bind:expanded={showsGestures}>
        <zstack
          testid="gesture-card"
          height={120}
          maxwidth="infinity"
          contentshape="rectangle"
          tapcount={2}
          ontap={(location) =>
            (lastGesture = `double tap at ${Math.round(location.x)}, ${Math.round(location.y)}`)}
          onlongpress={() => (lastGesture = "long press")}
          ondrag={(drag) => {
            if (drag.phase === "ended") {
              withAnimation(() => (cardOffset = { x: 0, y: 0 }), "bouncy");
              lastGesture = `drag by ${Math.round(drag.translation.x)}, ${Math.round(drag.translation.y)}`;
            } else {
              cardOffset = drag.translation;
            }
          }}
          onmagnify={(magnify) => {
            cardScale = magnify.phase === "ended" ? 1 : magnify.magnification;
            isPinched =
              magnify.phase === "ended" &&
              Math.abs(magnify.magnification - 1) > 0.2;
            if (isPinched) {
              lastGesture = `pinch to ${magnify.magnification.toFixed(1)}×`;
            }
          }}
          onrotate={(rotate) => {
            cardRotation = rotate.phase === "ended" ? 0 : rotate.degrees;
            if (
              rotate.phase === "ended" &&
              !isPinched &&
              Math.abs(rotate.degrees) > 10
            ) {
              lastGesture = `rotation by ${Math.round(rotate.degrees)}°`;
            }
          }}
        >
          <zstack
            maxwidth="infinity"
            maxheight="infinity"
            background="indigo"
            radius={16}
            offset={cardOffset}
            scale={cardScale}
            rotation={cardRotation}
          >
            <txt color="white" weight="semibold" alignment="center" padding
              >Double tap, long press, drag, pinch, or rotate this card</txt
            >
          </zstack>
        </zstack>
        <txt font="caption" color="secondary" testid="last-gesture"
          >Last gesture: {lastGesture}</txt
        >
      </disclosuregroup>

      <disclosuregroup title="Lifecycle" bind:expanded={showsLifecycle}>
        <toggle checked={showsTicker} onchange={(next) => (showsTicker = next)}
          >Show the ticker</toggle
        >
        {#if showsTicker}
          <txt testid="ticker" ontask={tick}
            >Ticked {ticks} times in run {tickerRuns}</txt
          >
        {/if}
        <txt font="caption" color="secondary" testid="ticker-status"
          >{tickerStatus}</txt
        >
      </disclosuregroup>

      <disclosuregroup title="Native" bind:expanded={showsNative}>
        <mapview
          testid="map"
          latitude={place.latitude}
          longitude={place.longitude}
          span={0.05}
          height={200}
          radius={12}
          onregionchange={(center) =>
            (mapCenter = `${center.latitude.toFixed(2)}, ${center.longitude.toFixed(2)}`)}
        >
          <mapmarker
            title={place.name}
            latitude={place.latitude}
            longitude={place.longitude}
            tint={theme.colorBrand600}
          />
        </mapview>
        <txt font="caption" color="secondary" testid="map-center"
          >Map center: {mapCenter}</txt
        >
        <button
          onclick={() =>
            (place = { latitude: 35.6764, longitude: 139.65, name: "Tokyo" })}
          >Go to Tokyo</button
        >
        <button onclick={takePhoto}>Take photo</button>
        {#if cameraStatus !== ""}
          <txt font="caption" color="secondary" testid="camera-status"
            >{cameraStatus}</txt
          >
        {/if}
        {#if photo != null}
          <asyncimage src={photo} height={120} />
        {/if}
        <button onclick={saveNote}>Save a note</button>
        {#if savedNote !== ""}
          <txt font="caption" color="secondary" testid="saved-note"
            >{savedNote}</txt
          >
        {/if}
      </disclosuregroup>
    </sn-list>

    <sn-inspector
      bind:presented={showsInspector}
      detents={["medium", "large"]}
      dragindicator="visible"
    >
      <vstack spacing={12} padding>
        <txt font="headline">Inspector</txt>
        <txt color="secondary">
          On iPad, this opens as a column beside the content.
        </txt>
        <button onclick={() => (showsInspector = false)}
          >Hide the inspector</button
        >
      </vstack>
    </sn-inspector>
    <sheet detents={["medium", "large"]} bind:presented={showSheet}>
      <vstack spacing={16} padding>
        <sn-icon name="sf:sparkles" font="largeTitle" color="accent" />
        <txt font="title2" weight="semibold">Hello from a sheet</txt>
        <txt color="secondary">
          The counter is at <txt weight="bold" color="primary">{count}</txt>.
        </txt>
        <txt
          font="footnote"
          color="secondary"
          markdown="Rendered by **[Svelte](https://svelte.dev)** as native **SwiftUI**."
        />
        <button onclick={() => (celebrating = !celebrating)}>
          {celebrating ? "Calm down" : "Celebrate"}
        </button>
        {#if celebrating}
          <sn-icon
            name="sf:party.popper.fill"
            label="Party popper"
            font="largeTitle"
            color="orange"
            transition={["scale", "opacity"]}
            animation="bouncy"
          />
        {/if}
        <button variant="prominent" onclick={() => (showSheet = false)}>
          Done
        </button>
      </vstack>
    </sheet>
  </sn-screen>

  {#if showsToolbars}
    <sn-screen
      title="Toolbars"
      subtitle="Items in every placement"
      titledisplaymode="inline"
      navbarvisibility={hidesNavBar ? "hidden" : "automatic"}
      tabbarvisibility={hidesTabBar ? "hidden" : "automatic"}
      backbuttonhidden={hidesBackButton}
      navbarbackground={colorsNavBar ? "mint" : undefined}
    >
      <sn-list>
        <txt color="secondary">
          Toolbar items sit in the navigation bar, the bottom bar, and the More
          menu.
        </txt>
        <toggle bind:checked={hidesNavBar}>Hide the navigation bar</toggle>
        <toggle bind:checked={hidesTabBar}>Hide the tab bar</toggle>
        <toggle bind:checked={hidesBackButton}>Hide the back button</toggle>
        <toggle bind:checked={colorsNavBar}>Color the navigation bar</toggle>
        <txt testid="bar-action" font="caption" color="secondary">
          {barAction == null ? "No action yet" : `Last action: ${barAction}`}
        </txt>
      </sn-list>
      <sn-toolbar placement="primaryAction">
        <sn-menu title="Edit" symbol="pencil.circle" testid="toolbar-menu">
          <button onclick={() => (barAction = "Duplicate")}>Duplicate</button>
          <button onclick={() => (barAction = "Rename")}>Rename</button>
        </sn-menu>
      </sn-toolbar>
      <sn-toolbar placement="secondaryAction">
        <button onclick={() => (barAction = "Pin")}>Pin</button>
        <button onclick={() => (barAction = "Share")}>Share</button>
      </sn-toolbar>
      <sn-toolbar placement="bottom">
        <button onclick={() => (page = Math.max(page - 1, 1))}>
          <sn-icon name="sf:chevron.backward" label="Previous page" />
        </button>
      </sn-toolbar>
      <sn-toolbar-spacer placement="bottom" />
      <sn-toolbar placement="bottom">
        <txt testid="page">Page {page} of 3</txt>
      </sn-toolbar>
      <sn-toolbar-spacer placement="bottom" />
      <sn-toolbar placement="bottom">
        <button onclick={() => (page = Math.min(page + 1, 3))}>
          <sn-icon name="sf:chevron.forward" label="Next page" />
        </button>
      </sn-toolbar>
    </sn-screen>
  {/if}

  {#if showsSearch}
    <Produce />
  {/if}

  {#if longList != null}
    <LongList kind={longList} />
  {/if}
</sn-stack>
