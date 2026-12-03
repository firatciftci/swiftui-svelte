import UIKit
import XCTest

@testable import SvelteHost

@MainActor
final class CameraModuleTests: XCTestCase {
    func testRejectsASecondPhotoWhileTheFirstIsTakingAndStillFinishesTheFirst() async throws {
        var shutter: CheckedContinuation<UIImage?, Never>?
        let opened = expectation(description: "The shutter opened.")
        let first = Task {
            try await CameraModule.takePhoto(fitting: 64, available: true) {
                await withCheckedContinuation {
                    shutter = $0
                    opened.fulfill()
                }
            }
        }
        await fulfillment(of: [opened], timeout: 10)
        do {
            _ = try await CameraModule.takePhoto(fitting: 64, available: true) { nil }
            XCTFail("A second photo started while the first was taking.")
        } catch {
            XCTAssertEqual(error, .busy)
        }
        let image = UIGraphicsImageRenderer(size: CGSize(width: 200, height: 100)).image { context in
            UIColor.red.setFill()
            context.fill(CGRect(x: 0, y: 0, width: 200, height: 100))
        }
        shutter?.resume(returning: image)
        let taken = try await first.value
        let photo = try XCTUnwrap(taken)
        XCTAssertEqual([photo.width, photo.height], [64, 32])
        XCTAssertFalse(photo.jpeg.isEmpty)
        let next = try await CameraModule.takePhoto(fitting: 64, available: true) { nil }
        XCTAssertNil(next)
    }

    func testRejectsAPhotoWithoutACamera() async {
        do {
            _ = try await CameraModule.takePhoto(fitting: 64, available: false) { nil }
            XCTFail("Took a photo without a camera.")
        } catch {
            XCTAssertEqual(error, .noCamera)
        }
    }
}
