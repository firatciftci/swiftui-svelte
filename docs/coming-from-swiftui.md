# Coming from SwiftUI

Svelte Native draws real SwiftUI views, so most of what you know carries over. You write the views as Svelte markup: each SwiftUI view is a lowercase element, each modifier is an attribute on it, and your state lives in Svelte runes instead of property wrappers.

## A screen in both

This SwiftUI screen lists to-dos, has an Add button in the toolbar, and opens a sheet:

```swift
struct TodosView: View {
    @State private var todos = [Todo(id: 1, title: "Buy milk", done: false)]
    @State private var isAdding = false

    var body: some View {
        NavigationStack {
            List {
                ForEach($todos) { $todo in
                    Toggle(todo.title, isOn: $todo.done)
                }
            }
            .navigationTitle("To-dos")
            .toolbar {
                Button { isAdding = true } label: { Label("Add", systemImage: "plus") }
            }
            .sheet(isPresented: $isAdding) { AddTodoView() }
        }
    }
}
```

The same screen in Svelte Native:

```svelte
<script lang="ts">
  import AddTodo from "./AddTodo.svelte";

  let todos = $state([{ id: 1, title: "Buy milk", done: false }]);
  let adding = $state(false);
</script>

<sn-stack>
  <sn-screen title="To-dos">
    <sn-list>
      {#each todos as todo (todo.id)}
        <label
          ><input type="checkbox" bind:checked={todo.done} />{todo.title}</label
        >
      {/each}
    </sn-list>
    <sn-toolbar>
      <button onclick={() => (adding = true)}>
        <sn-label title="Add" icon="sf:plus" />
      </button>
    </sn-toolbar>
    <dialog bind:open={adding}>
      <AddTodo />
    </dialog>
  </sn-screen>
</sn-stack>
```

Modifiers that attach something to a view, such as `.toolbar` and `.sheet`, become child elements of the view they attach to, and a `dialog` is presented while it has `open`, so `bind:open` shows it and sets your state back to `false` when the user swipes it away.

## Views and modifiers

| SwiftUI                                                         | Svelte Native                                                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `VStack(alignment: .leading, spacing: 8)`                       | `<vstack alignment="leading" spacing={8}>`                                                              |
| `HStack`, `ZStack`, `Spacer()`                                  | `<hstack>`, `<zstack>`, `<div class="flex-1"></div>`                                                    |
| `Text("Hi").font(.headline)`                                    | `<p font="headline">Hi</p>`                                                                             |
| `.font(.system(size: 17, weight: .semibold, design: .rounded))` | `size={17} weight="semibold" design="rounded"`                                                          |
| `.foregroundStyle(.secondary)`                                  | `color="secondary"`                                                                                     |
| `.padding()`, `.padding(.horizontal, 20)`                       | `padding`, `padding={{ horizontal: 20 }}`                                                               |
| `.frame(width: 120, height: 44)`                                | `width={120} height={44}`                                                                               |
| `.frame(maxWidth: .infinity)`                                   | `maxwidth="infinity"`                                                                                   |
| `.background(.yellow).clipShape(.rect(cornerRadius: 8))`        | `background="yellow" radius={8}`                                                                        |
| `Image(systemName: "star")`                                     | `<sn-icon name="sf:star" />`                                                                            |
| `Label("Inbox", systemImage: "tray")`                           | `<sn-label title="Inbox" icon="sf:tray" />`                                                             |
| `Button("Save") { save() }`                                     | `<button onclick={save}>Save</button>`                                                                  |
| `TextField("Name", text: $name)`                                | `<input placeholder="Name" bind:value={name} />`                                                        |
| `Toggle("Wi-Fi", isOn: $isOn)`                                  | `<label><input type="checkbox" bind:checked={isOn} />Wi-Fi</label>`                                     |
| `List`, `ScrollView`, `Form`, `Section`                         | `<sn-list>`, `<div class="overflow-y-auto">`, `<form>`, `<sn-section>`                                  |
| `NavigationStack` and `.navigationTitle("Inbox")`               | `<sn-stack>` and `<sn-screen title="Inbox">`                                                            |
| `NavigationLink(value: id)`                                     | `<sn-link value={id}>`                                                                                  |
| `.onTapGesture`, `.onAppear`, `.task`                           | `onclick`, an `IntersectionObserver`, or an `{@attach}` that aborts an `AbortController` in its cleanup |
| `GeometryReader`, `.onGeometryChange`                           | `onresize`, which receives `{ width, height }`                                                          |
| `withAnimation(.spring) { expanded = true }`                    | `withAnimation(() => (expanded = true), "spring")`                                                      |

The [element reference](reference.md) lists every element with the SwiftUI view it draws, and [Elements](elements.md) covers the modifiers in depth.

## State and data

| SwiftUI                        | Svelte                                              |
| ------------------------------ | --------------------------------------------------- |
| `@State`                       | `$state`                                            |
| A computed property            | `$derived`                                          |
| `@Binding`                     | A `$bindable` prop, passed with `bind:`             |
| An `@Observable` class         | `$state` in a `.svelte.ts` module                   |
| `.onChange(of:)`               | `$effect`                                           |
| `ForEach(items) { item in … }` | `{#each items as item (item.id)}`                   |
| `if` and `else` in `body`      | `{#if}` and `{:else}`                               |
| A custom `View`                | A `.svelte` component                               |
| `@Environment(\.colorScheme)`  | `env.colorScheme`, from `@sveltenative/swiftui/env` |
| `@FocusState`                  | `bind:focused`                                      |
| `@AppStorage`                  | `localStorage`, which is saved in `UserDefaults`    |

## What's different

- **Modifier order is fixed.** In SwiftUI, each modifier wraps the view, so the order you write them in changes the result. In Svelte Native, attributes apply in the same order no matter how you write them: the frame from `width` and `height`, then `padding` and `border`, then `background` and the `radius` clip, then effects such as shadows, transforms, and `opacity` last. So `<p padding background="yellow" radius={8}>` is `.padding().background(.yellow).clipShape(...)`, and `width={160} padding={16}` is 192 points wide, as `.frame(width: 160).padding(16)` would be. For a different order, wrap the element in another one, such as a `group` or a `vstack`, and put the outer modifiers on the wrapper. To draw a view behind or in front of an element, use a `<background>` or `<overlay>` child.
- **Controls are controlled.** A control shows the value from your state. When the user changes it, the element reports the change through `oninput` or `onchange`, and `bind:` updates your state for you. If your state ends up different from what the user entered, the control changes back to match. See [Forms](forms.md).
- **Styles are CSS.** A `<style>` block, the `style` attribute, and [Tailwind](tailwind.md) classes all compile to the same modifier attributes at build time. See [Styling](styling.md).
- **Layout without `GeometryReader`.** Read an element's size with `onresize`, size it relative to its container with `containerrelativeframe`, and see [Layouts](layouts.md) for the rest.
- **Your code runs in JavaScript.** Your Svelte code runs in JavaScriptCore on a thread of its own, not on the main actor. Svelte collects the changes from each handler and sends them to SwiftUI together, and SwiftUI then updates only the views that read the elements that changed.
- **You can still write native code.** When an app needs a SwiftUI view or an Apple API that Svelte Native doesn't cover, write it in Swift and call it from Svelte. See [Native modules](native-modules.md) and [Embedding](embedding.md).
