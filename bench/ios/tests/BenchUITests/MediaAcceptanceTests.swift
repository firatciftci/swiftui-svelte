import XCTest

final class MediaAcceptanceTests: BenchTestCase {
    func testMedia1ShowsTheGallery() {
        expectElement("media.photo.0")
        expectElement("media.photo.11")
    }

    func testMedia2OpensAPhoto() {
        tap("media.photo.2")
        expectLabel("media.viewer.caption", "Bridge in the rain")
        expectLabel("media.viewer.position", "3 of 12")
    }

    func testMedia3NextWrapsToTheFirstPhoto() {
        tap("media.photo.11")
        tap("media.viewer.next")
        expectLabel("media.viewer.caption", "Harbor at dawn")
        expectLabel("media.viewer.position", "1 of 12")
    }

    func testMedia4PreviousWrapsToTheLastPhoto() {
        tap("media.photo.0")
        tap("media.viewer.previous")
        expectLabel("media.viewer.position", "12 of 12")
    }

    func testMedia5PlaysAndPauses() {
        tap("media.photo.0")
        expectLabel("media.viewer.state", "Paused")
        tap("media.viewer.play")
        expectLabel("media.viewer.state", "Playing")
        tap("media.viewer.play")
        expectLabel("media.viewer.state", "Paused")
    }

    func testMedia6ClosesToTheGallery() {
        tap("media.photo.5")
        tap("media.viewer.close")
        expectElement("media.photo.5")
    }
}
