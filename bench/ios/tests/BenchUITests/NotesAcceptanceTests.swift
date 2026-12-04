import XCTest

final class NotesAcceptanceTests: BenchTestCase {
    func testNotes1ShowsTheSeedNotes() {
        expectLabel("notes.row.0.title", "Groceries")
        expectLabel("notes.row.2.title", "Reading")
        expectAbsent("notes.row.3")
    }

    func testNotes2AddsANoteAtTheTop() {
        tap("notes.add")
        type("Weekend plan", into: "notes.title")
        type("Hike the ridge trail.", into: "notes.body")
        tap("notes.done")
        expectLabel("notes.row.0.title", "Weekend plan")
        expectLabel("notes.row.3.title", "Reading")
    }

    func testNotes3SearchesTitlesAndBodies() {
        type("lemons", into: "notes.search")
        expectLabel("notes.row.0.title", "Groceries")
        expectAbsent("notes.row.1")
    }

    func testNotes4KeepsEditsAcrossLaunches() {
        tap("notes.row.1")
        replaceText(in: "notes.title", with: "Trip ideas 2026")
        tap("notes.done")
        relaunchKeepingState()
        expectLabel("notes.row.1.title", "Trip ideas 2026")
    }

    func testNotes5KeepsDeletionsAcrossLaunches() {
        tap("notes.row.2")
        tap("notes.delete")
        expectAbsent("notes.row.2")
        relaunchKeepingState()
        expectAbsent("notes.row.2")
    }

    func testNotes6ShowsUntitledNotes() {
        tap("notes.add")
        type("Scratch", into: "notes.body")
        tap("notes.done")
        expectLabel("notes.row.0.title", "Untitled note")
    }
}
