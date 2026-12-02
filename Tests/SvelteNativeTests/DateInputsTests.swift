import Foundation
import SwiftUI
import Testing

@testable import SvelteNative

struct DateInputsTests {
    private let english = Locale(identifier: "en_US")

    @Test func readsEachTypeAndWritesItBack() throws {
        let cases = [
            ("date", "2026-03-09"),
            ("time", "14:05"),
            ("time", "14:05:30"),
            ("datetime-local", "2026-03-09T14:05"),
            ("month", "2026-03"),
            ("week", "2026-W11"),
        ]
        for (type, text) in cases {
            let date = try #require(DateInputs.date(text, type: type))
            #expect(DateInputs.string(date, type: type) == text)
        }
    }

    @Test func rejectsTextThatDoesNotFitTheType() {
        #expect(DateInputs.date(nil, type: "date") == nil)
        #expect(DateInputs.date("2026-03", type: "date") == nil)
        #expect(DateInputs.date("14", type: "time") == nil)
        #expect(DateInputs.date("2026-03-09", type: "datetime-local") == nil)
        #expect(DateInputs.date("2026", type: "month") == nil)
        #expect(DateInputs.date("2026-03-09", type: "color") == nil)
    }

    @Test func formatsValuesForTheLocale() throws {
        let day = try #require(DateInputs.date("2026-03-09", type: "date"))
        #expect(DateInputs.formatted(day, type: "date", locale: english) == "Mar 9, 2026")
        let month = try #require(DateInputs.date("2026-03", type: "month"))
        #expect(DateInputs.formatted(month, type: "month", locale: english) == "March 2026")
        let time = try #require(DateInputs.date("14:05", type: "time"))
        #expect(DateInputs.formatted(time, type: "time", locale: english).hasPrefix("2:05"))
    }

    @Test func picksThePickerComponentsForTheType() {
        #expect(DateInputs.components("time") == .hourAndMinute)
        #expect(DateInputs.components("datetime-local") == [.date, .hourAndMinute])
        #expect(DateInputs.components("date") == .date)
        #expect(DateInputs.components("week") == .date)
    }
}
