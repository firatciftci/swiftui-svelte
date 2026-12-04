import SwiftUI
import Testing

@testable import SvelteNative

struct BoxGridTests {
    private let filling: Array<Double> = [1, 2, 41, 1, 8, 42, 1, 8, 44, 1, 1, -1, 1, 1, 64, 5, 1]

    @Test func readsTheColumnTemplateFromTheStyleTail() {
        #expect(BoxGrid.isGrid(filling))
        #expect(!BoxGrid.isGrid([1, 1, 41, 1, 8]))
        let tracks = BoxGrid.Track(minUnit: 1, min: 64, maxUnit: 5, max: 1)
        #expect(BoxGrid.template(BoxGrid.tail(of: filling)[44]) == [.filling([tracks])])
        let mixed: Array<Double> = [1, 2, 43, 1, 1, 3, 1, 1, 0, 5, 1, 44, 2, 0, 1, 80, 1, 80, 0, 0, 0, 5, 1, 47, 1]
        let tail = BoxGrid.tail(of: mixed)
        #expect(BoxGrid.template(tail[43]) == [.repeated(count: 3, [BoxGrid.Track(minUnit: 1, min: 0, maxUnit: 5, max: 1)])])
        #expect(
            BoxGrid.template(tail[44]) == [
                .track(BoxGrid.Track(minUnit: 1, min: 80, maxUnit: 1, max: 80)), .track(BoxGrid.Track(maxUnit: 5, max: 1)),
            ])
        #expect(tail[47] == [1])
    }

    @Test func turnsTracksIntoGridItems() {
        let items = BoxGrid.gridItems(BoxGrid.template(BoxGrid.tail(of: filling)[44]), spacing: 8)
        #expect(items.count == 1)
        guard case let .adaptive(minimum, _) = items.first?.size else {
            Issue.record("expected an adaptive column")
            return
        }
        #expect(minimum == 64)
        guard case let .fixed(width) = BoxGrid.size(of: BoxGrid.Track(minUnit: 1, min: 80, maxUnit: 1, max: 80)) else {
            Issue.record("expected a fixed column")
            return
        }
        #expect(width == 80)
        #expect(BoxGrid.gridItems([.repeated(count: 3, [BoxGrid.Track(maxUnit: 5, max: 1)])], spacing: 0).count == 3)
        #expect(BoxGrid.gridItems([], spacing: 0).count == 1)
    }

    @Test func repeatsAnAutoFillTrackWithoutAFixedSizeOnce() {
        let items = BoxGrid.gridItems([.filling([BoxGrid.Track(maxUnit: 5, max: 1)])], spacing: 0)
        #expect(items.count == 1)
        guard case .flexible = items.first?.size else {
            Issue.record("expected one flexible column")
            return
        }
    }

    @Test func findsSpansOnACell() {
        #expect(BoxGrid.spans([50, 2, 2, 51, 2, 2]))
        #expect(!BoxGrid.spans([50, 2, 1, 51, 2, 1]))
        #expect(!BoxGrid.spans([1, 1]))
    }
}
