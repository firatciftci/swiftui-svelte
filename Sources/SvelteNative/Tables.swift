import SwiftUI

struct TableElement: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    var body: some View {
        let columns = Tables.columns(of: node)
        let rows = node.renderedChildren.filter { $0.name == "sn-table-row" }
        let sorts = node.attributes["sort"] != nil || node.listens(to: "sortchange")
        switch (Lists.selection(of: node), sorts) {
        case (.disabled, false):
            Table(of: Node.self) {
                Tables.plain(columns)
            } rows: {
                Tables.rows(rows)
            }
        case (.disabled, true):
            Table(of: Node.self, sortOrder: sortOrder(columns)) {
                Tables.sortable(columns)
            } rows: {
                Tables.rows(rows)
            }
        case (.single, false):
            Table(of: Node.self, selection: single(rows)) {
                Tables.plain(columns)
            } rows: {
                Tables.rows(rows)
            }
        case (.single, true):
            Table(of: Node.self, selection: single(rows), sortOrder: sortOrder(columns)) {
                Tables.sortable(columns)
            } rows: {
                Tables.rows(rows)
            }
        case (.multiple, false):
            Table(of: Node.self, selection: multiple(rows)) {
                Tables.plain(columns)
            } rows: {
                Tables.rows(rows)
            }
        case (.multiple, true):
            Table(of: Node.self, selection: multiple(rows), sortOrder: sortOrder(columns)) {
                Tables.sortable(columns)
            } rows: {
                Tables.rows(rows)
            }
        }
    }

    private func single(_ rows: Array<Node>) -> Binding<Int?> {
        Binding {
            let selection = node.attributes["selection"]
            return rows.first { $0.attributes["tag"] != nil && $0.attributes["tag"] == selection }?.id
        } set: { id in
            let tag = rows.first { $0.id == id }?.attributes["tag"] ?? .null
            runtime.edit(node, "selection", to: tag, event: "selectionchange")
        }
    }

    private func multiple(_ rows: Array<Node>) -> Binding<Set<Int>> {
        Binding {
            guard case let .array(values) = node.attributes["selection"] else { return [] }
            return Set(rows.filter { $0.attributes["tag"].map(values.contains) == true }.map(\.id))
        } set: { ids in
            let tags = rows.filter { ids.contains($0.id) }.compactMap { $0.attributes["tag"] }
            runtime.edit(node, "selection", to: .array(tags), event: "selectionchange")
        }
    }

    private func sortOrder(_ columns: Array<Tables.Column>) -> Binding<Array<Tables.Order>> {
        Binding {
            guard case let .object(sort) = node.attributes["sort"],
                let column = columns.first(where: { $0.key == sort["column"] })
            else { return [] }
            return [Tables.Order(column: column.key, order: sort["order"]?.string == "reverse" ? .reverse : .forward)]
        } set: { orders in
            guard let order = orders.first else { return }
            let sort = JSONValue.object(["column": order.column, "order": .string(order.order == .reverse ? "reverse" : "forward")])
            runtime.edit(node, "sort", to: sort, event: "sortchange")
        }
    }
}

enum Tables {
    struct Column: Identifiable {
        let node: Node
        let index: Int
        var id: Int { node.id }
        var key: JSONValue { node.attributes["id"] ?? JSONValue(index) }
        var title: String { node.attributes["title"]?.string ?? "" }
    }

    struct Order: SortComparator {
        let column: JSONValue
        var order: SortOrder

        func compare(_: Node, _: Node) -> ComparisonResult { .orderedSame }
    }

    static func columns(of node: Node) -> Array<Column> {
        let columns = node.renderedChildren.filter { $0.name == "sn-table-column" }
        return columns.enumerated().map { Column(node: $1, index: $0) }
    }

    static func rows(_ rows: Array<Node>) -> some TableRowContent<Node> {
        ForEach(rows) { TableRow($0) }
    }

    static func plain(_ columns: Array<Column>) -> some TableColumnContent<Node, Never> {
        TableColumnForEach(columns) { column in
            TableColumn(column.title) { (row: Node) in Cell(row: row, index: column.index) }
                .width(min: width(column, "min"), ideal: width(column, "ideal"), max: width(column, "max"))
        }
    }

    static func sortable(_ columns: Array<Column>) -> some TableColumnContent<Node, Order> {
        TableColumnForEach(columns) { column in
            TableColumn(column.title, sortUsing: Order(column: column.key, order: .forward)) { (row: Node) in
                Cell(row: row, index: column.index)
            }
            .width(min: width(column, "min"), ideal: width(column, "ideal"), max: width(column, "max"))
        }
    }

    private static func width(_ column: Column, _ bound: String) -> CGFloat? {
        switch column.node.attributes["width"] {
        case let .number(width): CGFloat(width)
        case let .object(bounds): bounds[bound]?.number.map { CGFloat($0) }
        default: nil
        }
    }

    private struct Cell: View {
        let row: Node
        let index: Int

        var body: some View {
            let cells = row.renderedChildren
            if cells.indices.contains(index) { NodeView(node: cells[index]) }
        }
    }
}
