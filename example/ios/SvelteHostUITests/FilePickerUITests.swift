import XCTest

extension SvelteHostUITests {
    func testExportsAFileAndImportsItBack() {
        let name = "Notes \(UUID().uuidString.prefix(8))"
        app.terminate()
        app.launchArguments = ["-catalog", "fileexporter"]
        app.launch()
        let notes = app.textViews["export-notes"]
        waitFor(notes)
        notes.tap()
        notes.typeText("\(name)\n")
        let field = app.textFields["export-name"]
        field.tap()
        field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 5) + name)
        app.buttons["export-file"].tap()
        let save = app.buttons["DOCPicker.actionButton"]
        XCTAssertTrue(save.appears(timeout: 10), app.debugDescription)
        let filename = app.textFields["DOCPicker.filenameTextField"]
        XCTAssertTrue(filename.appears(timeout: 10), app.debugDescription)
        XCTAssertEqual(filename.value as? String, name)
        save.tap()
        XCTAssertTrue(app.staticTexts["export-result"].waitForLabel("Saved as \(name).txt", timeout: 10), app.debugDescription)

        app.terminate()
        app.launchArguments = ["-catalog", "fileimporter"]
        app.launch()
        let open = app.buttons["import-files"]
        waitFor(open)
        open.tap()
        let browse = app.buttons["Browse"]
        XCTAssertTrue(browse.appears(timeout: 10), app.debugDescription)
        browse.tap()
        let phone = app.cells["DOC.sidebar.item.On My iPhone"]
        if phone.appears(timeout: 3) { phone.tap() }
        let item = app.staticTexts[name].firstMatch
        XCTAssertTrue(item.appears(timeout: 10), app.debugDescription)
        item.tap()
        let identifier = "DOC.navBarAction.com.apple.DocumentManager.action.multipleSelection"
        app.buttons.matching(NSPredicate(format: "identifier == %@ OR label == 'Open'", identifier)).firstMatch.tap()
        let imported = app.staticTexts["imported-name"]
        XCTAssertTrue(imported.appears(timeout: 10), app.debugDescription)
        XCTAssertEqual(imported.label, "\(name).txt")
        XCTAssertEqual(app.staticTexts["imported-text"].label, "\(name) Buy milk Call Sam")
        XCTAssertTrue(open.waitForHittable())
    }

    func testKeepsBothOrReplacesAFileWithTheSameName() {
        let name = "Twice \(UUID().uuidString.prefix(8))"
        app.terminate()
        app.launchArguments = ["-catalog", "fileexporter"]
        app.launch()
        let field = app.textFields["export-name"]
        waitFor(field)
        field.tap()
        field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 5) + name)
        let result = app.staticTexts["export-result"]
        let save = app.buttons["DOCPicker.actionButton"]
        func export(choosing choice: String?) {
            app.buttons["export-file"].tap()
            XCTAssertTrue(save.appears(timeout: 10), app.debugDescription)
            sleep(1)
            save.tap()
            if let choice {
                let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
                let inApp = app.buttons[choice]
                let inSystem = springboard.buttons[choice]
                let deadline = Date.now.addingTimeInterval(10)
                while !inApp.exists, !inSystem.exists, Date.now < deadline { usleep(200_000) }
                XCTAssertTrue(inApp.exists || inSystem.exists, springboard.debugDescription)
                sleep(1)
                (inApp.exists ? inApp : inSystem).tap()
            }
        }

        export(choosing: nil)
        XCTAssertTrue(result.waitForLabel("Saved as \(name).txt", timeout: 10), result.label)
        export(choosing: "Keep Both")
        XCTAssertTrue(result.waitForLabel("Saved as \(name) 2.txt", timeout: 10), result.label)
        export(choosing: "Replace")
        XCTAssertTrue(result.waitForLabel("Saved as \(name).txt", timeout: 10), result.label)
        XCTAssertFalse(app.staticTexts["export-error"].exists)
        app.buttons["export-file"].tap()
        XCTAssertTrue(save.appears(timeout: 10), "the exporter opens again after saving over a file")
    }

    func testPicksPhotosAndShowsThemFromObjectURLs() {
        app.terminate()
        app.launchArguments = ["-catalog", "photospicker"]
        app.launch()
        let pick = app.buttons["pick-photos"]
        waitFor(pick)
        pick.tap()
        let cancel = app.navigationBars["Photos"].buttons["Cancel"]
        XCTAssertTrue(cancel.appears(timeout: 10), app.debugDescription)
        cancel.tap()
        XCTAssertTrue(cancel.disappears(timeout: 5))
        XCTAssertFalse(app.images["picked-photo"].exists)

        pick.tap()
        let photos = app.images.matching(identifier: "PXGGridLayout-Info")
        XCTAssertTrue(photos.firstMatch.appears(timeout: 10), app.debugDescription)
        photos.element(boundBy: 0).tap()
        photos.element(boundBy: 1).tap()
        app.navigationBars["Photos"].buttons["Done"].tap()
        let info = app.staticTexts.matching(identifier: "picked-info")
        XCTAssertTrue(info.element(boundBy: 1).appears(timeout: 15), app.debugDescription)
        XCTAssertEqual(info.count, 2)
        for index in 0..<2 {
            XCTAssertTrue(info.element(boundBy: index).label.contains(", image/jpeg, "), info.element(boundBy: index).label)
        }
        let image = app.images.matching(identifier: "picked-photo")
        XCTAssertEqual(image.count, 2)
        for index in 0..<2 {
            let size = image.element(boundBy: index).frame.size
            XCTAssertEqual(min(size.width, size.height), 96, "\(size)")
        }
    }
}
