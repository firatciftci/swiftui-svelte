import SwiftUI

private struct SharedNamespaceKey: EnvironmentKey {
    static let defaultValue: Namespace.ID? = nil
}

extension EnvironmentValues {
    var sharedNamespace: Namespace.ID? {
        get { self[SharedNamespaceKey.self] }
        set { self[SharedNamespaceKey.self] = newValue }
    }
}

struct SharedNamespace: ViewModifier {
    let node: Node
    @Namespace private var namespace

    func body(content: Content) -> some View {
        content.overriding(\.sharedNamespace, with: node.attributes["namespace"]?.isTrue == true ? namespace : nil)
    }
}

struct MatchedGeometry: ViewModifier {
    let node: Node
    @Environment(\.sharedNamespace) private var namespace
    @Namespace private var unmatched

    func body(content: Content) -> some View {
        let id = node.attributes["matchedid"]?.string
        content.matchedGeometryEffect(id: id ?? "", in: id != nil ? namespace ?? unmatched : unmatched)
    }
}

private struct TransitionNamespaceKey: EnvironmentKey {
    static let defaultValue: Namespace.ID? = nil
}

extension EnvironmentValues {
    var transitionNamespace: Namespace.ID? {
        get { self[TransitionNamespaceKey.self] }
        set { self[TransitionNamespaceKey.self] = newValue }
    }
}

enum Zoom {
    static func sourceID(_ value: JSONValue?) -> String? {
        switch value {
        case let .string(id) where !id.isEmpty: id
        case .number: value?.string
        default: nil
        }
    }

    static func destinationID(_ value: JSONValue?) -> String? {
        guard case let .object(options) = value else { return nil }
        return sourceID(options["zoom"])
    }
}

struct TransitionSource: ViewModifier {
    let node: Node
    @Environment(\.transitionNamespace) private var namespace
    @Namespace private var unmatched

    func body(content: Content) -> some View {
        let attributes = node.attributes
        let id = Zoom.sourceID(attributes["matchedtransitionsource"])
        let corners = RoundedRectangle(
            cornerRadius: CGFloat(max(attributes["radius"]?.number ?? 0, 0)), style: Effects.cornerStyle(attributes["cornerstyle"]))
        content.matchedTransitionSource(id: id ?? "", in: id != nil ? namespace ?? unmatched : unmatched) { $0.clipShape(corners) }
    }
}

struct ZoomDestination: ViewModifier {
    let node: Node
    @Environment(\.transitionNamespace) private var namespace

    @ViewBuilder func body(content: Content) -> some View {
        #if os(iOS) || os(visionOS)
            if let id = Zoom.destinationID(node.attributes["navigationtransition"]), let namespace {
                content.navigationTransition(.zoom(sourceID: id, in: namespace))
            } else {
                content
            }
        #else
            content
        #endif
    }
}
