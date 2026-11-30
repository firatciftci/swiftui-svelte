import Testing

@testable import SvelteSwiftUI

struct SceneAccessoryTests {
    @Test func readsTheKindOfAccessory() {
        #expect(SceneAccessories.isCamera(.string("camera")))
        #expect(!SceneAccessories.isCamera(.string("external")))
        #expect(!SceneAccessories.isCamera(nil))
    }

    @Test func staysEnabledUntilTheAppTurnsItOff() {
        #expect(SceneAccessories.isEnabled(nil))
        #expect(SceneAccessories.isEnabled(.bool(true)))
        #expect(!SceneAccessories.isEnabled(.bool(false)))
    }

    @Test func attachesToAnyElement() {
        #expect(Node.attachments.contains("sceneaccessory"))
        #expect(ModifierSet.byAttachment["sceneaccessory"] == .attachments)
    }
}
