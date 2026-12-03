import XCTest

final class CatalogFirstQuarterUITests: CatalogUITestCase {
    func testOpensTheFirstQuarterOfTheCatalog() {
        openCatalog(from: 0, to: 35)
    }
}

final class CatalogSecondQuarterUITests: CatalogUITestCase {
    func testOpensTheSecondQuarterOfTheCatalog() {
        openCatalog(from: 35, to: 70)
    }
}

final class CatalogThirdQuarterUITests: CatalogUITestCase {
    func testOpensTheThirdQuarterOfTheCatalog() {
        openCatalog(from: 70, to: 105)
    }
}

final class CatalogFourthQuarterUITests: CatalogUITestCase {
    func testOpensTheFourthQuarterOfTheCatalog() {
        openCatalog(from: 105)
    }
}

class CatalogUITestCase: UITestCase {
    func openCatalog(from start: Int = 0, to end: Int? = nil, visit: (String) -> Void = { _ in }) {
        tab("Catalog")
        waitFor(app.navigationBars["Catalog"])
        let rows = catalogRows()
        if end == nil { XCTAssertEqual(rows.count, 108, "Found \(rows)") }
        for identifier in rows[start..<min(end ?? rows.count, rows.count)] {
            reach(identifier, in: rows)
            app.buttons[identifier].tap()
            open(identifier, visit: visit)
        }
    }

    private func catalogRows() -> Array<String> {
        var rows: Array<String> = []
        var stalled = 0
        while stalled < 2 {
            let visible = visibleCatalogRows(partly: true)
            rows.append(contentsOf: visible.filter { !rows.contains($0) })
            drag(by: 0.3)
            stalled = visibleCatalogRows(partly: true) == visible ? stalled + 1 : 0
        }
        return rows
    }

    private func reach(_ identifier: String, in rows: Array<String>) {
        guard let target = rows.firstIndex(of: identifier) else { return }
        for _ in 0..<150 {
            let visible = visibleCatalogRows()
            if visible.contains(identifier) { return }
            let last = visible.last.flatMap(rows.firstIndex(of:)) ?? 0
            drag(by: target > last ? 0.3 : -0.3)
        }
        XCTFail("Couldn't scroll to \(identifier)")
    }

    private func drag(by fraction: CGFloat) {
        let window = app.windows.firstMatch
        window.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.55 + fraction / 2))
            .press(forDuration: 0.05, thenDragTo: window.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.55 - fraction / 2)))
    }

    private func visibleCatalogRows(partly: Bool = false) -> Array<String> {
        guard let root = try? app.snapshot() else { return [] }
        var rows: Array<(identifier: String, frame: CGRect)> = []
        var top = root.frame.minY
        var bottom = root.frame.maxY
        var pending = [root]
        while let node = pending.popLast() {
            switch node.elementType {
            case .navigationBar, .tabBar:
                if node.frame.midY < root.frame.midY {
                    top = max(top, node.frame.maxY)
                } else {
                    bottom = min(bottom, node.frame.minY)
                }
            case .button where node.identifier.hasPrefix("catalog-") && node.identifier != "catalog-close":
                rows.append((node.identifier, node.frame))
            default:
                break
            }
            pending.append(contentsOf: node.children)
        }
        return
            rows
            .filter { partly ? $0.frame.maxY > top && $0.frame.minY < bottom : $0.frame.minY >= top && $0.frame.maxY <= bottom }
            .sorted { $0.frame.minY < $1.frame.minY }
            .map(\.identifier)
    }

    private func open(_ identifier: String, visit: (String) -> Void) {
        let close = app.buttons["catalog-close"]
        let titled = app.navigationBars.buttons["Catalog"]
        let vertical = app.buttons["BackButton"].firstMatch
        if !soon({ close.exists || titled.exists || vertical.exists }) {
            attachScreenshot("\(identifier) didn't open")
            XCTFail("\(identifier) didn't open")
        }
        XCTAssertFalse(
            app.staticTexts.containing(NSPredicate(format: "label BEGINSWITH 'Unknown element'")).firstMatch.exists,
            "\(identifier) has an unknown element")
        visit(String(identifier.dropFirst("catalog-".count)))
        let leave = { close.exists ? close.tap() : (titled.exists ? titled : vertical).tap() }
        leave()
        if !app.navigationBars["Catalog"].appears(timeout: 2), close.exists || titled.exists || vertical.exists { leave() }
        XCTAssertTrue(app.navigationBars["Catalog"].appears(), "\(identifier) didn't close")
    }

    private func soon(_ condition: () -> Bool) -> Bool {
        let deadline = Date().addingTimeInterval(10)
        while !condition() {
            guard Date() < deadline else { return false }
            RunLoop.current.run(until: Date().addingTimeInterval(0.1))
        }
        return true
    }
}
