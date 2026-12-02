import XCTest

final class AccessibilityAuditUITests: UITestCase {
    private static let largestSizePages = [
        "accessibility", "alert", "btn", "disclosuregroup", "formview", "grid", "labeledcontent", "labelview", "list",
        "menuview", "navstack", "picker", "searchable", "sectionview", "sheet", "slider", "stepper", "tabview",
        "textfield", "toggle", "toolbar", "txt",
    ]

    func testAuditsCatalogPagesAtTheLargestTextSize() {
        for page in Self.largestSizePages {
            app.terminate()
            app.launchArguments = [
                "-resetStorage", "-catalog", page,
                "-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL",
            ]
            app.launch()
            waitFor(app.navigationBars.firstMatch)
            audit(page, atLargestSize: true)
        }
        XCTAssertTrue(auditFindings.isEmpty, auditFindings.joined(separator: "\n"))
    }
}

extension UITestCase {
    private static let systemDrawn: Set<String> = [
        "charts", "colorpicker", "datepicker", "gauge", "multidatepicker", "tips", "tipview",
    ]
    private static let fixedSizes: Set<String> = ["environment", "tailwind", "tailwind-native", "txt", "typography"]

    func audit(_ page: String, atLargestSize: Bool = false) {
        let device = ProcessInfo.processInfo.environment["SIMULATOR_DEVICE_NAME"] ?? ""
        guard atLargestSize || (UIDevice.current.userInterfaceIdiom == .phone && !device.contains("Duo")) else { return }
        let bars = barFrames()
        do {
            try app.performAccessibilityAudit { issue in
                if Self.reason(excusing: issue, on: page, atLargestSize: atLargestSize, bars: bars) == nil {
                    self.auditFindings.append(
                        "\(page): \(issue.compactDescription) on \(issue.element?.debugDescription.prefix(300) ?? "an element")")
                }
                return true
            }
        } catch {
            auditFindings.append("\(page): \(error)")
        }
        RunLoop.current.run(until: Date().addingTimeInterval(1))
    }

    private func barFrames() -> Array<CGRect> {
        guard let root = try? app.snapshot() else { return [] }
        var frames: Array<CGRect> = []
        var pending = [root]
        while let node = pending.popLast() {
            if [.navigationBar, .tabBar, .toolbar].contains(node.elementType) { frames.append(node.frame) }
            pending.append(contentsOf: node.children)
        }
        return frames
    }

    private static func reason(
        excusing issue: XCUIAccessibilityAuditIssue, on page: String, atLargestSize: Bool, bars: Array<CGRect>
    ) -> String? {
        let frame = issue.element?.frame ?? .zero
        let label = issue.element?.label ?? ""
        switch issue.auditType {
        case .contrast:
            return """
                The app picks the colors, the catalog shows blurred, faded, and low-contrast styles on purpose, \
                and the audit can't measure text over Liquid Glass.
                """
        case .textClipped where issue.element?.elementType == .textField:
            return "A single-line text field scrolls its text, so the system truncates a long placeholder."
        case .textClipped where [("toggle", "Bold"), ("disclosuregroup", "Notes.txt")].contains(where: { $0 == (page, label) }):
            return "A screenshot at the largest size shows this text in full."
        case .elementDetection where page == "lazyvstack":
            return "Rows scroll under the translucent pinned headers, and the audit reads their text through the header."
        case .textClipped where !atLargestSize:
            return "At the default size the audit guesses at clipping. The audit at the largest size checks the real layout."
        case .hitRegion where page == "maps" && label == "Legal":
            return "MapKit draws the Legal link in the corner of the map."
        case .elementDetection where page == "maps" && issue.element == nil:
            return "MapKit draws the place names on the map as part of the map's own image."
        case _ where systemDrawn.contains(page):
            return "The system draws this control, chart, or tip."
        case .dynamicType where bars.contains { $0.intersects(frame) }:
            return "Bars cap the size of their text, as UIKit's bars do."
        case .dynamicType where fixedSizes.contains(page):
            return "The page shows fixed font sizes, which don't follow Dynamic Type by design."
        case .dynamicType where page == "viewthatfits":
            return "At larger sizes the stacked buttons replace the side-by-side ones instead of growing."
        case .sufficientElementDescription where label.wholeMatch(of: #/\$[\d.,]+|\d+(\.\d+)+|[\w-]+\.[a-z]+/#) != nil:
            return "VoiceOver reads prices, versions, file names, and domains well, though the audit doesn't take them for words."
        default:
            return nil
        }
    }
}
