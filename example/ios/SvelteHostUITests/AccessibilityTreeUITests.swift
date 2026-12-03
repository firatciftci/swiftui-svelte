import XCTest

final class AccessibilityTreeUITests: UITestCase {
    private static let traitNames: Array<(bit: UInt64, name: String)> = [
        (1 << 0, "button"), (1 << 1, "link"), (1 << 2, "image"), (1 << 3, "selected"), (1 << 4, "playsSound"),
        (1 << 5, "keyboardKey"), (1 << 6, "staticText"), (1 << 7, "summaryElement"), (1 << 8, "notEnabled"),
        (1 << 9, "updatesFrequently"), (1 << 10, "searchField"), (1 << 11, "startsMediaSession"), (1 << 12, "adjustable"),
        (1 << 13, "allowsDirectInteraction"), (1 << 14, "causesPageTurn"), (1 << 15, "tabBar"), (1 << 16, "header"),
        (1 << 53, "toggle"),
    ]
    private static let typeNames = [
        "any", "other", "application", "group", "window", "sheet", "drawer", "alert", "dialog", "button", "radioButton",
        "radioGroup", "checkBox", "disclosureTriangle", "popUpButton", "comboBox", "menuButton", "toolbarButton", "popover",
        "keyboard", "key", "navigationBar", "tabBar", "tabGroup", "toolbar", "statusBar", "table", "tableRow", "tableColumn",
        "outline", "outlineRow", "browser", "collectionView", "slider", "pageIndicator", "progressIndicator",
        "activityIndicator", "segmentedControl", "picker", "pickerWheel", "switch", "toggle", "link", "image", "icon",
        "searchField", "scrollView", "scrollBar", "staticText", "textField", "secureTextField", "datePicker", "textView",
        "menu", "menuItem", "menuBar", "menuBarItem", "map", "webView", "incrementArrow", "decrementArrow", "timeline",
        "ratingIndicator", "valueIndicator", "splitGroup", "splitter", "relevanceIndicator", "colorWell", "helpTag", "matte",
        "dockItem", "ruler", "rulerMarker", "grid", "levelIndicator", "cell", "layoutArea", "layoutItem", "handle", "stepper",
        "tab", "touchBar", "statusItem",
    ]

    func testDumpsTheAccessibilityTreeOfEachCatalogPage() throws {
        let environment = ProcessInfo.processInfo.environment
        guard let output = environment["ACCESSIBILITY_TREE_OUTPUT"], let pages = environment["ACCESSIBILITY_TREE_PAGES"] else {
            throw XCTSkip("Run `nr accessibility-tree` to dump the tree.")
        }
        var lines: Array<String> = []
        for page in pages.split(separator: ",") {
            app.terminate()
            app.launchArguments = ["-resetStorage", "-catalog", String(page)]
            app.launch()
            _ = app.navigationBars.firstMatch.waitForExistence(timeout: 10)
            RunLoop.current.run(until: Date().addingTimeInterval(1.5))
            lines.append("# \(page)")
            if let root = try? app.snapshot() { describe(root, depth: 0, into: &lines) }
        }
        try lines.joined(separator: "\n").appending("\n").write(toFile: output, atomically: true, encoding: .utf8)
    }

    private func describe(_ node: XCUIElementSnapshot, depth: Int, into lines: inout Array<String>) {
        var parts = [String(repeating: "  ", count: depth) + Self.typeName(node.elementType)]
        let traits = Self.traits(of: node)
        if !traits.isEmpty { parts.append("[\(traits.joined(separator: " "))]") }
        if !node.identifier.isEmpty { parts.append("#\(node.identifier)") }
        if !node.label.isEmpty { parts.append("label=\(Self.quoted(node.label))") }
        if let value = node.value.map({ "\($0)" }), !value.isEmpty { parts.append("value=\(Self.quoted(value))") }
        if node.isSelected { parts.append("selected") }
        if !node.isEnabled { parts.append("disabled") }
        lines.append(parts.joined(separator: " "))
        for child in node.children { describe(child, depth: depth + 1, into: &lines) }
    }

    private static func quoted(_ text: String) -> String {
        "\"\(text.replacingOccurrences(of: "\n", with: "\\n"))\""
    }

    private static func typeName(_ type: XCUIElement.ElementType) -> String {
        typeNames.indices.contains(Int(type.rawValue)) ? typeNames[Int(type.rawValue)] : "type\(type.rawValue)"
    }

    private static func traits(of node: XCUIElementSnapshot) -> Array<String> {
        guard let object = node as? NSObject, object.responds(to: NSSelectorFromString("traits")),
            let bits = object.value(forKey: "traits") as? UInt64
        else { return [] }
        return traitNames.filter { bits & $0.bit != 0 }.map(\.name)
    }
}
