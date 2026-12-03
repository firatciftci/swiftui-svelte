import SwiftUI

extension EnvironmentValues {
    @Entry var timelineDate: Date?
}

enum Timeline {
    enum Schedule: Equatable {
        case periodic(TimeInterval)
        case animation

        init(_ value: JSONValue?) {
            switch value {
            case .string("everyminute"): self = .periodic(60)
            case .string("animation"): self = .animation
            case .object(let fields):
                let seconds = fields["periodic"]?.number ?? 0
                self = .periodic(seconds > 0 ? seconds : 1)
            default: self = .periodic(1)
            }
        }
    }

    nonisolated struct Ticks: TimelineSchedule {
        let interval: TimeInterval
        let isPaused: Bool

        func entries(from startDate: Date, mode: TimelineScheduleMode) -> UnfoldSequence<Date, Double> {
            let step = mode == .lowFrequency ? max(interval, 60) : interval
            let isPaused = isPaused
            return sequence(state: (startDate.timeIntervalSinceReferenceDate / step).rounded(.down)) { tick in
                guard tick.isFinite else { return nil }
                let date = Date(timeIntervalSinceReferenceDate: tick * step)
                tick = isPaused ? .infinity : tick + 1
                return date
            }
        }
    }

    struct Ticking<Content: View>: View {
        let schedule: Schedule
        let isPaused: Bool
        @ViewBuilder let content: () -> Content

        var body: some View {
            switch schedule {
            case .animation:
                TimelineView(.animation(minimumInterval: nil, paused: isPaused)) { context in
                    content().environment(\.timelineDate, context.date)
                }
            case .periodic(let interval):
                TimelineView(Ticks(interval: interval, isPaused: isPaused)) { context in
                    content().environment(\.timelineDate, context.date)
                }
            }
        }
    }
}

struct TimelineElement: View {
    let node: Node

    var body: some View {
        Timeline.Ticking(schedule: Timeline.Schedule(node.attributes["schedule"]), isPaused: node.attributes["paused"]?.isTrue == true) {
            Children(node: node)
        }
    }
}

struct DateText: View {
    let node: Node
    @Environment(\.timelineDate) private var timelineDate

    var body: some View {
        let attributes = node.attributes
        let date = attributes["datetime"]?.date ?? timelineDate ?? .now
        Group {
            if let style = Self.style(attributes) {
                Text(date, style: style)
            } else {
                Text(date, format: Self.format(attributes) ?? Date.FormatStyle(date: .numeric, time: .shortened))
            }
        }
        .gated(attributes["monospaceddigit"]?.isTrue == true) { $0.monospacedDigit() }
    }

    static func style(_ attributes: [String: JSONValue]) -> Text.DateStyle? {
        switch attributes["style"]?.string {
        case "time": .time
        case "date": .date
        case "relative": .relative
        case "offset": .offset
        case "timer": .timer
        default: nil
        }
    }

    static func format(_ attributes: [String: JSONValue]) -> Date.FormatStyle? {
        guard style(attributes) == nil else { return nil }
        let date: Date.FormatStyle.DateStyle? =
            switch attributes["date"]?.string {
            case "numeric": .numeric
            case "abbreviated": .abbreviated
            case "long": .long
            case "complete": .complete
            case "omitted": .omitted
            default: nil
            }
        let time: Date.FormatStyle.TimeStyle? =
            switch attributes["time"]?.string {
            case "shortened": .shortened
            case "standard": .standard
            case "complete": .complete
            case "omitted": .omitted
            default: nil
            }
        return Date.FormatStyle(date: date ?? .numeric, time: time ?? .shortened)
    }
}
