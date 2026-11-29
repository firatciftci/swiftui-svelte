import SwiftUI
import Testing

@testable import SvelteSwiftUI

struct KeyboardTests {
    @Test func readsShortcutsWithModifiers() {
        #expect(Keys.shortcut("cmd+s") == KeyboardShortcut("s", modifiers: .command))
        #expect(Keys.shortcut("cmd+shift+n") == KeyboardShortcut("n", modifiers: [.command, .shift]))
        #expect(Keys.shortcut("ctrl+option+up") == KeyboardShortcut(.upArrow, modifiers: [.control, .option]))
        #expect(Keys.shortcut("escape") == KeyboardShortcut(.escape, modifiers: []))
        #expect(Keys.shortcut("cmd++") == KeyboardShortcut("+", modifiers: .command))
        #expect(Keys.shortcut("default") == .defaultAction)
        #expect(Keys.shortcut("cancel") == .cancelAction)
    }

    @Test func rejectsShortcutsItCantRead() {
        #expect(Keys.shortcut("") == nil)
        #expect(Keys.shortcut("cmd+") == nil)
        #expect(Keys.shortcut("super+s") == nil)
        #expect(Keys.shortcut("cmd+save") == nil)
        #expect(Keys.shortcut("cmd+cmd+s") == nil)
        #expect(Keys.shortcut(.number(4)) == nil)
    }

    @Test func namesKeysBothWays() {
        #expect(Keys.key("left") == .leftArrow)
        #expect(Keys.key("pagedown") == .pageDown)
        #expect(Keys.key("a") == KeyEquivalent("a"))
        #expect(Keys.key("arrow") == nil)
        #expect(Keys.name(of: .return) == "return")
        #expect(Keys.name(of: KeyEquivalent("k")) == "k")
        #expect(Keys.names(of: [.command, .shift]) == ["cmd", "shift"])
    }

    @Test func readsAListOfKeysToHandle() {
        #expect(Keys.set(["left", "right", "q"]) == [.leftArrow, .rightArrow, KeyEquivalent("q")])
        #expect(Keys.set(nil) == nil)
        #expect(Keys.set(["left", "sideways"]) == nil)
        #expect(Keys.set("left") == nil)
    }
}
