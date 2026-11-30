import XCTest

extension SvelteHostUITests {
    func testSharesFilesUnderTheirNamesAndWithAChosenPreview() {
        openShareSheet("share-notes")
        XCTAssertTrue(app.navigationBars["Notes.txt"].appears(timeout: 10), app.debugDescription)
        app.cells["Save to Files"].tap()
        let name = app.textFields["DOCPicker.filenameTextField"]
        XCTAssertTrue(name.appears(timeout: 10), app.debugDescription)
        XCTAssertEqual(name.value as? String, "Notes")
        app.buttons["Cancel"].firstMatch.tap()

        openShareSheet("share-preview")
        XCTAssertTrue(app.navigationBars["Svelte, in orange"].appears(timeout: 10), app.debugDescription)
        XCTAssertTrue(app.cells["Open in Safari"].exists, app.debugDescription)

        openShareSheet("share-all")
        let actions = app.collectionViews["activityCollectionView"]
        XCTAssertTrue(actions.appears(timeout: 10), app.debugDescription)
        XCTAssertTrue(actions.cells["Copy"].exists, app.debugDescription)
    }

    private func openShareSheet(_ identifier: String) {
        app.terminate()
        app.launchArguments = ["-catalog", "sharelink"]
        app.launch()
        let share = app.buttons[identifier]
        waitFor(share)
        share.tap()
    }
}
