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
    @State private var todos = TwinTodos()
    @AppStorage("twin.tab") private var tab = "todos"

    var body: some View {
        TabView(selection: $tab) {
            Tab("To-dos", systemImage: "checklist", value: "todos") {
                TwinTodosScreen(todos: todos)
            }
            .badge(todos.remaining)
            TabSection("Examples") {
                Tab("Catalog", systemImage: "square.grid.2x2", value: "catalog") { Text("Catalog") }
                Tab("Playground", systemImage: "sparkles", value: "playground") { Text("Playground") }
            }
            Tab("Settings", systemImage: "gearshape", value: "settings") { Text("Settings") }
        }
        .tabViewStyle(.sidebarAdaptable)
        .onAppear { Self.signposter.emitEvent("Show component", "twin") }
    }
}

private struct TwinTodosScreen: View {
    let todos: TwinTodos
    @State private var draft = ""
    @State private var query = ""
    @State private var filter = "all"

    var body: some View {
        NavigationStack {
            List {
                HStack {
                    TextField("New to-do", text: $draft)
                    Button("Add", action: add).buttonStyle(.borderedProminent).disabled(draft.isEmpty)
                }
                Section {
                    ForEach(Bindable(todos).items.filter { matches($0.wrappedValue) }) { $todo in
                        HStack(spacing: 12) {
                            Toggle(todo.title, isOn: $todo.done)
                            Button {
                            } label: {
                                Image(systemName: "chevron.right").foregroundStyle(.secondary).accessibilityLabel("Details")
                            }
                        }
                        .listRowBackground(todo.done ? Color.green.opacity(0.12) : nil)
                        .swipeActions {
                            Button(role: .destructive) {
                            } label: {
                                Image(systemName: "trash").accessibilityLabel("Delete")
                            }
                        }
                        .contextMenu {
                            Button("Show details", systemImage: "info.circle") {}
                        }
                    }
                    .onDelete { _ in }
                    .onMove { _, _ in }
                }
                Text(todos.remaining == 0 ? "All done" : "\(todos.remaining) left").font(.footnote).foregroundStyle(.secondary)
            }
            .navigationTitle("To-dos")
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search to-dos")
            .searchScopes($filter) {
                Text("All").tag("all")
                Text("Open").tag("open")
                Text("Done").tag("done")
            }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { EditButton() }
                ToolbarItem { Button("Clear done") { todos.items.removeAll { $0.done } } }
            }
        }
    }

    private func add() {
        todos.items.append(TwinTodo(id: (todos.items.map(\.id).max() ?? 0) + 1, title: draft, done: false))
        draft = ""
    }

    private func matches(_ todo: TwinTodo) -> Bool {
        let isInScope = filter == "all" || todo.done == (filter == "done")
        return isInScope && (query.isEmpty || todo.title.localizedCaseInsensitiveContains(query))
    }
}
