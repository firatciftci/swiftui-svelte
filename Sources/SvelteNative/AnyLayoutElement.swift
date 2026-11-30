import SwiftUI

struct AnyLayoutElement: View {
    enum Kind { case vstack, hstack, zstack, flowstack }

    let node: Node

    var body: some View {
        let layout = Self.layout(node.attributes)
        layout { Children(node: node) }
    }

    static func kind(_ value: JSONValue?) -> Kind {
        switch value?.string {
        case "hstack": .hstack
        case "zstack": .zstack
        case "flowstack": .flowstack
        default: .vstack
        }
    }

    static func layout(_ attributes: [String: JSONValue]) -> AnyLayout {
        let name = attributes["alignment"]?.string
        let alignment = Styles.alignment(name)
        let spacing = attributes["spacing"]?.number.map { CGFloat($0) }
        switch kind(attributes["layout"]) {
        case .vstack: return AnyLayout(VStackLayout(alignment: alignment.horizontal, spacing: spacing))
        case .hstack: return AnyLayout(HStackLayout(alignment: alignment.vertical, spacing: spacing))
        case .zstack: return AnyLayout(ZStackLayout(alignment: alignment))
        case .flowstack:
            let gap = spacing ?? 8
            return AnyLayout(
                FlowLayout(
                    spacing: gap, lineSpacing: attributes["linespacing"]?.number.map { CGFloat($0) } ?? gap,
                    fraction: flowFraction(name)))
        }
    }

    static func flowFraction(_ name: String?) -> CGFloat {
        guard name != nil else { return 0 }
        switch Styles.alignment(name).horizontal {
        case .leading: return 0
        case .trailing: return 1
        default: return 0.5
        }
    }
}
