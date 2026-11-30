import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct SymbolEffectTests {
    private func ink(_ attributes: [String: JSONValue]) throws -> Int {
        let node = Node(id: 1, kind: .element, name: "sfsymbol", text: "")
        node.setOwnAttributes(attributes.merging(["name": .string("star.fill")]) { $1 })
        let view = Symbol(node: node).font(.system(size: 30)).foregroundStyle(.black).frame(width: 40, height: 40).background(.white)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 1
        let pixels = try Pixels(renderer)
        var count = 0
        for index in stride(from: 0, to: pixels.bytes.count, by: 4) where pixels.bytes[index] < 128 { count += 1 }
        return count
    }

    @Test func readsTheAppearAndDisappearEffectsAndTheirScope() {
        #expect(SymbolAnimation("appear") == .appear)
        #expect(SymbolAnimation("disappear") == .disappear)
        #expect(SymbolScope("byLayer") == .byLayer)
        #expect(SymbolScope("wholeSymbol") == .wholeSymbol)
        #expect(SymbolScope("bogus") == nil)
        #expect(SymbolScope(nil) == nil)
    }

    @Test func showsAnAppearingSymbolOnceItEntersAndWhileActive() {
        #expect(SymbolAnimation.appear.hides(isActive: true, hasEntered: false))
        #expect(!SymbolAnimation.appear.hides(isActive: true, hasEntered: true))
        #expect(SymbolAnimation.appear.hides(isActive: false, hasEntered: true))
        #expect(SymbolAnimation.disappear.hides(isActive: true, hasEntered: true))
        #expect(SymbolAnimation.disappear.hides(isActive: true, hasEntered: false))
        #expect(!SymbolAnimation.disappear.hides(isActive: false, hasEntered: false))
    }

    @Test func hidesTheSymbolWhileTheEffectHidesIt() throws {
        let plain = try ink([:])
        #expect(plain > 200)
        #expect(try ink(["effect": .string("disappear")]) == 0)
        #expect(try ink(["effect": .string("disappear"), "active": .bool(false)]) == plain)
        #expect(try ink(["effect": .string("appear"), "active": .bool(false)]) == 0)
        #expect(try ink(["effect": .string("bounce"), "effectscope": .string("byLayer")]) == plain)
        #expect(try ink(["effect": .string("pulse"), "effectscope": .string("wholeSymbol"), "trigger": .number(1)]) == plain)
    }
}
