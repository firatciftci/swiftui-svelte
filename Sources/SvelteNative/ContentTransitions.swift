import SwiftUI

enum ContentTransitions {
    static func transition(_ value: JSONValue?, for node: Node) -> ContentTransition? {
        switch value?.string {
        case "identity": .identity
        case "opacity": .opacity
        case "interpolate": .interpolate
        case "numeric": number(in: node).map { .numericText(value: $0) } ?? .numericText()
        case "symbol": .symbolEffect(.replace)
        default: nil
        }
    }

    static func content(of node: Node) -> String {
        var content = node.attributes["name"]?.string ?? ""
        for child in node.children where child.kind == .text { content += child.text }
        return content
    }

    private static func number(in node: Node) -> Double? {
        var text = ""
        for child in node.children where child.kind == .text { text += child.text }
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return Double(trimmed) ?? (try? Double(trimmed, format: .number))
    }
}
