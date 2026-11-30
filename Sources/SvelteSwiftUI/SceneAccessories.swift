import SwiftUI

enum SceneAccessories {
    static func isCamera(_ value: JSONValue?) -> Bool {
        value?.string == "camera"
    }

    static func isEnabled(_ value: JSONValue?) -> Bool {
        value?.isTrue ?? true
    }
}

struct SceneAccessory: ViewModifier {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime

    func body(content: Content) -> some View {
        #if os(iOS) && !targetEnvironment(macCatalyst)
            if SceneAccessories.isCamera(node.attributes["variant"]) {
                if #available(iOS 27.1, *) {
                    content.sceneAccessory {
                        CameraCaptureAccessory(isEnabled: isEnabled) { accessory }
                            .onAvailabilityChange(perform: availabilityChanged)
                    }
                } else {
                    content
                }
            } else if #available(iOS 27, *) {
                content.sceneAccessory {
                    ExternalNonInteractiveAccessory(isEnabled: isEnabled) { accessory }
                        .onAvailabilityChange(perform: availabilityChanged)
                }
            } else {
                content
            }
        #else
            content
        #endif
    }

    private var accessory: some View {
        VStack(spacing: 0) { Children(node: node) }.environment(runtime)
    }

    private var isEnabled: Binding<Bool> {
        Binding {
            SceneAccessories.isEnabled(node.attributes["enabled"])
        } set: { isEnabled in
            runtime.edit(node, "enabled", to: .bool(isEnabled), event: "enabledchange")
        }
    }

    private func availabilityChanged(_ isAvailable: Bool) {
        runtime.dispatch(node.id, "availabilitychange", .bool(isAvailable))
    }
}
