import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct TimelineTests {
    @Test func readsTheSchedule() {
        #expect(Timeline.Schedule(nil) == .periodic(1))
        #expect(Timeline.Schedule(.string("everysecond")) == .periodic(1))
        #expect(Timeline.Schedule(.string("everyminute")) == .periodic(60))
        #expect(Timeline.Schedule(.string("animation")) == .animation)
        #expect(Timeline.Schedule(.object(["periodic": .number(0.5)])) == .periodic(0.5))
        #expect(Timeline.Schedule(.object(["periodic": .number(0)])) == .periodic(1))
    }

    @Test func ticksOnWholeIntervalsAndStopsWhilePaused() {
        let start = Date(timeIntervalSinceReferenceDate: 10.3)
        let ticks = Array(Timeline.Ticks(interval: 1, isPaused: false).entries(from: start, mode: .normal).prefix(3))
        #expect(ticks.map(\.timeIntervalSinceReferenceDate) == [10, 11, 12])
        let paused = Array(Timeline.Ticks(interval: 1, isPaused: true).entries(from: start, mode: .normal).prefix(3))
        #expect(paused.map(\.timeIntervalSinceReferenceDate) == [10])
        let dimmed = Array(Timeline.Ticks(interval: 1, isPaused: false).entries(from: start, mode: .lowFrequency).prefix(2))
        #expect(dimmed.map(\.timeIntervalSinceReferenceDate) == [0, 60])
    }

    @Test func formatsTheDateWithItsDateAndTimeParts() throws {
        let date = try #require(BridgeJSON.date(from: "2026-11-29T14:05:09Z"))
        var style = try #require(DateText.format(["date": .string("omitted"), "time": .string("standard")]))
        style.locale = Locale(identifier: "en_US_POSIX")
        style.timeZone = try #require(TimeZone(identifier: "UTC"))
        #expect(style.format(date).replacing("\u{202F}", with: " ") == "2:05:09 PM")
        #expect(DateText.format([:]) == Date.FormatStyle(date: .numeric, time: .shortened))
        #expect(DateText.format(["style": .string("timer")]) == nil)
        #expect(DateText.style(["style": .string("timer")]) == .timer)
        #expect(DateText.style([:]) == nil)
    }

    #if canImport(AppKit)
        @Test func passesEachTickDownToItsContent() async throws {
            final class Seen { var dates: Array<Date> = [] }
            let seen = Seen()
            struct Probe: View {
                let seen: Seen
                @Environment(\.timelineDate) private var date
                var body: some View {
                    Color.clear.frame(width: 10, height: 10).onChange(of: date, initial: true) { seen.dates.append(date ?? .distantPast) }
                }
            }
            let host = NSHostingView(rootView: Timeline.Ticking(schedule: .periodic(0.25), isPaused: false) { Probe(seen: seen) })
            host.frame = CGRect(x: 0, y: 0, width: 40, height: 40)
            let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            window.isReleasedWhenClosed = false
            window.contentView = host
            window.orderBack(nil)
            defer { window.close() }
            try await eventually {
                host.layoutSubtreeIfNeeded()
                return Set(seen.dates).count >= 3
            }
            for date in seen.dates {
                let ticks = date.timeIntervalSinceReferenceDate / 0.25
                #expect(ticks == ticks.rounded())
            }
        }
    #endif
}
