import SwiftUI
import Testing

@testable import SvelteNative

struct InputTests {
    @Test func readsButtonRoles() {
        #expect(Inputs.role("destructive") == .destructive)
        #expect(Inputs.role("cancel") == .cancel)
        #expect(Inputs.role("bogus") == nil)
        #expect(Inputs.role(nil) == nil)
        if #available(iOS 26, macOS 26, visionOS 26, *) {
            #expect(Inputs.role("confirm") == .confirm)
            #expect(Inputs.role("close") == .close)
        }
    }

    @Test func readsControlSizes() {
        #expect(Inputs.controlSize("mini") == .mini)
        #expect(Inputs.controlSize("small") == .small)
        #expect(Inputs.controlSize("regular") == .regular)
        #expect(Inputs.controlSize("large") == .large)
        #expect(Inputs.controlSize("extraLarge") == .extraLarge)
        #expect(Inputs.controlSize("huge") == nil)
    }

    @Test func readsBorderShapes() {
        #expect(Inputs.borderShape(.string("capsule")) != nil)
        #expect(Inputs.borderShape(.string("circle")) != nil)
        #expect(Inputs.borderShape(.string("roundedRectangle")) != nil)
        #expect(Inputs.borderShape(.string("automatic")) != nil)
        #expect(Inputs.borderShape(.number(12)) != nil)
        #expect(Inputs.borderShape(.string("hexagon")) == nil)
        #expect(Inputs.borderShape(nil) == nil)
    }

    @Test func readsEnterKeyHints() {
        for name in ["enter", "done", "go", "next", "search", "send"] {
            #expect(Inputs.enterKeyHint(name) != nil)
        }
        #expect(Inputs.enterKeyHint("previous") == nil)
        #expect(Inputs.enterKeyHint(nil) == nil)
    }

    @Test func givesInlineLinksANodeURL() throws {
        let url = try #require(Links.url(for: 42))
        #expect(Links.node(in: url) == 42)
        #expect(Links.node(in: try #require(URL(string: "https://example.com/42"))) == nil)
    }

    #if os(iOS) || os(visionOS)
        @Test func readsKeyboardTypes() {
            #expect(Inputs.keyboardType("email") == .emailAddress)
            #expect(Inputs.keyboardType("decimal") == .decimalPad)
            #expect(Inputs.keyboardType("numeric") == .numberPad)
            #expect(Inputs.keyboardType("signed") == .numbersAndPunctuation)
            #expect(Inputs.keyboardType("url") == .URL)
            #expect(Inputs.keyboardType("tel") == .phonePad)
            #expect(Inputs.keyboardType("search") == .webSearch)
            #expect(Inputs.keyboardType("bogus") == nil)
        }

        @Test func readsContentTypes() {
            #expect(Inputs.contentType("email") == .emailAddress)
            #expect(Inputs.contentType("current-password") == .password)
            #expect(Inputs.contentType("new-password") == .newPassword)
            #expect(Inputs.contentType("one-time-code") == .oneTimeCode)
            #expect(Inputs.contentType("postal-code") == .postalCode)
            #expect(Inputs.contentType("bogus") == nil)
        }

        @Test func readsAutocapitalization() {
            for name in ["off", "none", "on", "words", "sentences", "characters"] {
                #expect(Inputs.autocapitalization(name) != nil)
            }
            #expect(Inputs.autocapitalization("shout") == nil)
        }
    #endif
}
