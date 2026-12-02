import SwiftUI
import os

private struct TwinTodo: Codable, Identifiable {
    var id: Int
    var title: String
    var done: Bool
}

@Observable
private final class TwinTodos {
    var items: Array<TwinTodo>

    init() {
        let saved = UserDefaults.standard.string(forKey: "twin.todos").flatMap { $0.data(using: .utf8) }
        items =
            saved.flatMap { try? JSONDecoder().decode(Array<TwinTodo>.self, from: $0) } ?? [
                TwinTodo(id: 1, title: "Read the custom renderer docs", done: true),
                TwinTodo(id: 2, title: "Render Svelte with SwiftUI", done: false),
            ]
    }

    var remaining: Int { items.count { !$0.done } }
}

struct SwiftUITwin: View {
    private static let signposter = OSSignposter(subsystem: "dev.sveltenative", category: .pointsOfInterest)
    private static let language = Locale.Language(identifier: Bundle.main.preferredLocalizations.first ?? "en")
    @State private var todos = TwinTodos()
    @AppStorage("twin.tab") private var tab = "todos"
    @AppStorage("twin.tabs") private var customization = TabViewCustomization()

    var body: some View {
        TabView(selection: $tab) {
            Tab("To-dos", systemImage: "checklist", value: "todos") {
                TwinTodosScreen(todos: todos)
            }
            .badge(todos.remaining)
            .customizationID("todos")
            TabSection("Examples") {
                Tab("Catalog", systemImage: "square.grid.2x2", value: "catalog") { Text("Catalog") }
                    .customizationID("catalog")
                Tab("Playground", systemImage: "sparkles", value: "playground") { Text("Playground") }
                    .customizationID("playground")
            }
            .customizationID("examples")
            Tab("Settings", systemImage: "gearshape", value: "settings") { Text("Settings") }
                .customizationID("settings")
        }
        .tabViewStyle(.sidebarAdaptable)
        .tabViewCustomization($customization)
        .environment(\.locale, Locale(identifier: Self.language.maximalIdentifier))
        .environment(\.layoutDirection, Self.language.characterDirection == .rightToLeft ? .rightToLeft : .leftToRight)
        .onAppear { Self.signposter.emitEvent("Show component", "twin") }
    }
}

private struct TwinTodosScreen: View {
    let todos: TwinTodos
    @State private var path: Array<Int> = []
    @State private var draft = ""
    @State private var query = ""
    @State private var filter = "all"
    @State private var isSearching = false
    @FocusState private var isEditing: Bool

    var body: some View {
        let visible = todos.items.indices.filter { matches(todos.items[$0]) }
        let finished = todos.items.count - todos.remaining
        NavigationStack(path: $path) {
            List {
                HStack {
                    TextField("New to-do", text: $draft)
                        .focused($isEditing)
                        .onSubmit { if add() { isEditing = true } }
                    Button("Add") {
                        if add() { isEditing = false }
                    }
                    .buttonStyle(.borderedProminent)
                }
                Section {
                    ForEach(visible, id: \.self) { index in
                        row(index)
                    }
                    .onDelete { offsets in todos.items.remove(atOffsets: IndexSet(offsets.map { visible[$0] })) }
                    .onMove(perform: query.isEmpty && filter == "all" ? { todos.items.move(fromOffsets: $0, toOffset: $1) } : nil)
                }
                if visible.isEmpty, !query.isEmpty {
                    ContentUnavailableView.search(text: query)
                }
                Text(todos.remaining == 0 ? "All done" : "\(todos.remaining) left").font(.footnote).foregroundStyle(.secondary)
            }
            .animation(.default, value: visible)
            .navigationTitle("To-dos")
            .navigationDestination(for: Int.self) { id in
                Text(todos.items.first { $0.id == id }?.title ?? "")
            }
            .searchable(
                text: $query, isPresented: $isSearching, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search to-dos"
            )
            .searchScopes($filter) {
                Text("All").tag("all")
                Text("Open").tag("open")
                Text("Done").tag("done")
            }
            .onChange(of: isSearching) { if !isSearching { filter = "all" } }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { EditButton() }
                if finished > 0 {
                    ToolbarItem { Button("Clear done") { todos.items.removeAll { $0.done } } }
                }
            }
        }
    }

    private func row(_ index: Int) -> some View {
        let todo = todos.items[index]
        return HStack(spacing: 12) {
            Toggle(todo.title, isOn: Bindable(todos).items[index].done)
            Button {
                path.append(todo.id)
            } label: {
                Image(systemName: "chevron.right").foregroundStyle(.secondary).accessibilityLabel("Details")
            }
        }
        .listRowBackground(todo.done ? Color.green.opacity(0.12) : nil)
        .swipeActions {
            Button(role: .destructive) {
                todos.items.removeAll { $0.id == todo.id }
            } label: {
                Image(systemName: "trash").accessibilityLabel("Delete")
            }
        }
        .contextMenu {
            Button(
                todo.done ? "Mark as not done" : "Mark as done", systemImage: todo.done ? "circle" : "checkmark.circle"
            ) {
                todos.items[index].done.toggle()
            }
            Button("Show details", systemImage: "info.circle") { path.append(todo.id) }
            Divider()
            Button("Delete", systemImage: "trash", role: .destructive) { todos.items.removeAll { $0.id == todo.id } }
        } preview: {
            VStack(alignment: .leading, spacing: 6) {
                Text(todo.title).font(.headline)
                Text(todo.done ? "Done" : "Not done yet").font(.subheadline).foregroundStyle(.secondary)
            }
            .padding(20)
        }
    }

    private func add() -> Bool {
        let title = draft.trimmingCharacters(in: .whitespaces)
        guard !title.isEmpty else { return false }
        todos.items.append(TwinTodo(id: (todos.items.map(\.id).max() ?? 0) + 1, title: title, done: false))
        draft = ""
        return true
    }

    private func matches(_ todo: TwinTodo) -> Bool {
        let needle = query.trimmingCharacters(in: .whitespaces).lowercased()
        let isInScope = filter == "all" || todo.done == (filter == "done")
        return isInScope && (needle.isEmpty || todo.title.lowercased().contains(needle))
    }
}
