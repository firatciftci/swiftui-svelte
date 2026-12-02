<script lang="ts">
  const mails = [
    { id: "1", subject: "Welcome" },
    { id: "2", subject: "Invoice" },
  ];

  let tab = $state("mail");
  let query = $state("");
  let sheetOpen = $state(false);
  let alertOpen = $state(false);
  let notes = $state("");
  let accepted = $state(false);
  let choice = $state("apple");
</script>

<sn-tabs
  value={tab}
  onchange={(event) => (tab = event.currentTarget.getAttribute("value") ?? tab)}
>
  <sn-tab value="mail" label="Mail" icon="inbox">
    <sn-stack>
      <sn-screen id="mail" heading="Mail">
        <sn-toolbar>
          <button id="compose" type="button">Compose</button>
          <sn-menu label="More" icon="ellipsis">
            <button type="button">Archive</button>
            <button type="button">Mark as read</button>
          </sn-menu>
        </sn-toolbar>
        <sn-search>
          <input
            type="search"
            aria-label="Search mail"
            placeholder="Search"
            bind:value={query}
          />
        </sn-search>
        <sn-list>
          <sn-section header="Today" footer="Two messages">
            {#each mails.filter((mail) => mail.subject
                .toLowerCase()
                .includes(query.toLowerCase())) as mail (mail.id)}
              <a href="#mail-{mail.id}" data-testid="mail-row">
                <span>{mail.subject}</span>
                <sn-icon name="chevron-right"></sn-icon>
              </a>
            {:else}
              <sn-empty
                icon="search"
                heading="No results"
                description="Try another search."
              ></sn-empty>
            {/each}
          </sn-section>
          <sn-section header="Settings">
            <label
              >Notifications <input
                type="checkbox"
                switch
                bind:checked={accepted}
              /></label
            >
            <label
              >Choice
              <select bind:value={choice}>
                <option value="apple">Apple</option>
                <option value="pear">Pear</option>
              </select>
            </label>
          </sn-section>
        </sn-list>
      </sn-screen>

      {#each mails as mail (mail.id)}
        <sn-screen id="mail-{mail.id}" heading={mail.subject}>
          <sn-label icon="star">Starred</sn-label>
          <p>Body of {mail.subject}</p>
          <button
            type="button"
            data-testid="share"
            onclick={() => (sheetOpen = true)}>Share</button
          >
          <button
            type="button"
            data-testid="delete"
            onclick={() => (alertOpen = true)}>Delete</button
          >
        </sn-screen>
      {/each}
    </sn-stack>
  </sn-tab>

  <sn-tab value="notes" label="Notes" icon="pencil">
    <sn-stack>
      <sn-screen heading="Notes">
        <form>
          <fieldset>
            <legend>Note</legend>
            <textarea aria-label="Note text" bind:value={notes}></textarea>
            <output>{notes.length} characters</output>
          </fieldset>
          <input type="range" min="0" max="10" value="4" aria-label="Volume" />
          <input type="number" min="0" max="9" value="2" aria-label="Count" />
          <input type="date" value="2026-12-01" aria-label="Day" />
          <progress value="3" max="4">3 of 4</progress>
          <meter value="0.6" min="0" max="1">60%</meter>
        </form>
        <details>
          <summary>Details</summary>
          <time datetime="2026-12-01">December 1</time>
          <img
            src="data:image/gif;base64,R0lGODlhAQABAAAAACw="
            alt="Blank pixel"
            width="1"
            height="1"
          />
        </details>
        <p class="note" data-testid="tailwind">Tailwind text</p>
        <div class="p-4" data-testid="padded">Padded by a utility class</div>
        <sn-icon name="no-such-icon"></sn-icon>
      </sn-screen>
    </sn-stack>
  </sn-tab>

  <sn-tab value="more" label="More" icon="settings">
    <sn-stack>
      <sn-screen heading="More">
        <sn-empty
          icon="star"
          heading="Nothing yet"
          description="Starred items appear here."
        ></sn-empty>
      </sn-screen>
    </sn-stack>
  </sn-tab>
</sn-tabs>

<dialog
  presentation="sheet"
  open={sheetOpen}
  onclose={() => (sheetOpen = false)}
  data-testid="sheet"
>
  <div>
    <button type="button" onclick={() => (sheetOpen = false)}>Done</button>
  </div>
</dialog>

<dialog
  role="alertdialog"
  open={alertOpen}
  onclose={() => (alertOpen = false)}
  data-testid="alert"
>
  <p>Delete this message?</p>
  <button type="button" onclick={() => (alertOpen = false)}>Cancel</button>
</dialog>
