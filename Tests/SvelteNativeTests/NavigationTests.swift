import SwiftUI
import Testing

@testable import SvelteNative

struct NavigationTests {
    @Test func readsBarVisibility() {
        #expect(Bars.visibility(.bool(false)) == .hidden)
        #expect(Bars.visibility(.string("hidden")) == .hidden)
        #expect(Bars.visibility(.string("")) == .visible)
        #expect(Bars.visibility(.bool(true)) == .visible)
        #expect(Bars.visibility(.string("automatic")) == .automatic)
        #expect(Bars.visibility(.string("bogus")) == nil)
        #expect(Bars.visibility(nil) == nil)
    }

    @Test func readsToolbarRolesAndPriorities() {
        let describe = { (value: JSONValue?) in Bars.role(value).map { String(describing: $0) } }
        #expect(describe("editor") == String(describing: ToolbarRole.editor))
        #expect(describe("automatic") == String(describing: ToolbarRole.automatic))
        #expect(describe("bogus") == nil)
        #expect(describe(nil) == nil)
        #if os(iOS)
            #expect(describe("browser") == String(describing: ToolbarRole.browser))
            #expect(describe("navigationStack") == String(describing: ToolbarRole.navigationStack))
            #expect(describe("browser") != describe("editor"))
        #endif
        if #available(iOS 27, macOS 26.1, *) {
            #expect(Bars.priority(.string("low")) == .low)
            #expect(Bars.priority(.string("high")) == .high)
            #expect(Bars.priority(.string("automatic")) == .automatic)
            #expect(Bars.priority(nil) == nil)
        }
        #expect(ModifierSet.byAttribute["toolbarrole"] == .attachments)
    }

    @Test func readsToolbarPlacements() {
        let describe = { (name: String?) in String(describing: Bars.placement(name)) }
        #expect(describe("principal") == String(describing: ToolbarItemPlacement.principal))
        #expect(describe("secondaryAction") == String(describing: ToolbarItemPlacement.secondaryAction))
        #expect(describe("cancellationAction") == String(describing: ToolbarItemPlacement.cancellationAction))
        #expect(describe("status") == String(describing: ToolbarItemPlacement.status))
        #expect(describe("principal") != describe("status"))
        #if os(macOS)
            #expect(describe(nil) == String(describing: ToolbarItemPlacement.primaryAction))
            #expect(describe("leading") == String(describing: ToolbarItemPlacement.navigation))
        #else
            #expect(describe(nil) == String(describing: ToolbarItemPlacement.topBarTrailing))
            #expect(describe("leading") == String(describing: ToolbarItemPlacement.topBarLeading))
            #expect(describe("bottom") == String(describing: ToolbarItemPlacement.bottomBar))
            #expect(describe("keyboard") == String(describing: ToolbarItemPlacement.keyboard))
        #endif
    }

    #if os(iOS)
        @Test func readsTitleDisplayModes() {
            #expect(Bars.titleDisplayMode("inline") == .inline)
            #expect(Bars.titleDisplayMode("large") == .large)
            #expect(Bars.titleDisplayMode("automatic") == .automatic)
            #expect(Bars.titleDisplayMode("bogus") == nil)
        }

        @Test func readsPageIndexDisplay() {
            let describe = { (value: JSONValue?) in String(describing: Tabs.indexDisplayMode(value)) }
            #expect(describe(.string("visible")) == String(describing: PageTabViewStyle.IndexDisplayMode.always))
            #expect(describe(.bool(true)) == String(describing: PageTabViewStyle.IndexDisplayMode.always))
            #expect(describe(.string("hidden")) == String(describing: PageTabViewStyle.IndexDisplayMode.never))
            #expect(describe(nil) == String(describing: PageTabViewStyle.IndexDisplayMode.automatic))
        }
    #endif

    @Test func flattensTabSections() {
        let tab = { (id: Int) in Node(id: id, kind: .element, name: "sn-tab", text: "") }
        let first = tab(1)
        let section = Node(id: 2, kind: .element, name: "sn-tab-group", text: "")
        let second = tab(3)
        let third = tab(4)
        third.setOwnAttribute("value", .string("search"))
        section.children = [second, third]
        let tabs = Tabs.tabs(in: [first, section])
        #expect(tabs.map(\.id) == [1, 3, 4])
        #expect(Tabs.value(of: first, in: tabs) == .number(0))
        #expect(Tabs.value(of: second, in: tabs) == .number(1))
        #expect(Tabs.value(of: third, in: tabs) == .string("search"))
    }

    @Test func readsWhereTheTabsStart() {
        #expect(Tabs.placement(.string("tabBar")) == .tabBar)
        #expect(Tabs.placement(.string("automatic")) == .automatic)
        #expect(Tabs.placement(.string("top")) == .automatic)
        #expect(Tabs.placement(nil) == nil)
        #if os(macOS)
            #expect(Tabs.placement(.string("sidebar")) == .automatic)
        #else
            #expect(Tabs.placement(.string("sidebar")) == .sidebar)
        #endif
    }

    @Test func readsTabCustomization() {
        #expect(Tabs.customizationKey(nil) == nil)
        #expect(Tabs.customizationKey(.string("")) == nil)
        #expect(Tabs.customizationKey(.string("main")) == "SvelteNative.tabs.main")
        #expect(Tabs.customizationID(of: .string("inbox")) == "inbox")
        #expect(Tabs.customizationID(of: .number(2)) == "2")
        #expect(Tabs.visibility(.string("hidden")) == .hidden)
        #expect(Tabs.visibility(.string("visible")) == .visible)
        #expect(Tabs.visibility(nil) == .automatic)
        #if !os(macOS)
            let describe = { (value: JSONValue?) in String(describing: Tabs.behavior(value)) }
            #expect(describe(.string("disabled")) == String(describing: TabCustomizationBehavior.disabled))
            #expect(describe(.string("reorderable")) == String(describing: TabCustomizationBehavior.reorderable))
            #expect(describe(nil) == String(describing: TabCustomizationBehavior.automatic))
        #endif
    }

    #if os(iOS)
        @available(iOS 26, *)
        @Test func namesBottomAccessoryPlacements() {
            #expect(BottomAccessory.name(of: .expanded) == "expanded")
            #expect(BottomAccessory.name(of: .inline) == "inline")
            #expect(BottomAccessory.name(of: nil) == nil)
        }
    #endif

    @Test func readsBadges() {
        #expect(Tabs.badge(.number(3)) != nil)
        #expect(Tabs.badge(.string("New")) != nil)
        #expect(Tabs.badge(.number(0)) == nil)
        #expect(Tabs.badge(.string("")) == nil)
        #expect(Tabs.badge(.null) == nil)
        #expect(Tabs.badge(nil) == nil)
    }

    @Test func roundTripsSplitViewColumns() {
        for name in ["all", "doubleColumn", "detailOnly", "automatic"] {
            #expect(SplitView.name(of: SplitView.visibility(name)) == name)
        }
        #expect(SplitView.visibility("bogus") == .automatic)
        #expect(SplitView.visibility(nil) == .automatic)
        for name in ["sidebar", "content", "detail"] {
            #expect(SplitView.name(of: SplitView.column(name, count: 3)) == name)
        }
        #expect(SplitView.column("content", count: 2) == .sidebar)
        #expect(SplitView.column(nil, count: 3) == .sidebar)
    }
}
