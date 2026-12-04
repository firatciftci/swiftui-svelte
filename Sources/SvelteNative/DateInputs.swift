import SwiftUI

enum DateInputs {
    private static let gregorian: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        return calendar
    }()

    private static let weeks: Calendar = {
        var calendar = Calendar(identifier: .iso8601)
        calendar.timeZone = .current
        return calendar
    }()

    static func date(_ text: String?, type: String) -> Date? {
        guard let text else { return nil }
        let numbers = text.split { !$0.isNumber }.compactMap { Int($0) }
        switch (type, numbers.count) {
        case ("date", 3):
            return gregorian.date(from: DateComponents(year: numbers[0], month: numbers[1], day: numbers[2]))
        case ("time", 2...3):
            return gregorian.date(
                from: DateComponents(
                    year: 2000, month: 1, day: 1, hour: numbers[0], minute: numbers[1], second: numbers.count > 2 ? numbers[2] : 0))
        case ("datetime-local", 5...6):
            return gregorian.date(
                from: DateComponents(
                    year: numbers[0], month: numbers[1], day: numbers[2], hour: numbers[3], minute: numbers[4],
                    second: numbers.count > 5 ? numbers[5] : 0))
        case ("month", 2):
            return gregorian.date(from: DateComponents(year: numbers[0], month: numbers[1], day: 1))
        case ("week", 2):
            return weeks.date(from: DateComponents(weekday: 2, weekOfYear: numbers[1], yearForWeekOfYear: numbers[0]))
        default:
            return nil
        }
    }

    static func string(_ date: Date, type: String) -> String {
        let parts = gregorian.dateComponents([.year, .month, .day, .hour, .minute, .second], from: date)
        let week = weeks.dateComponents([.yearForWeekOfYear, .weekOfYear], from: date)
        let (year, month, day) = (parts.year ?? 0, parts.month ?? 1, parts.day ?? 1)
        let (hour, minute, second) = (parts.hour ?? 0, parts.minute ?? 0, parts.second ?? 0)
        let clock = second == 0 ? String(format: "%02d:%02d", hour, minute) : String(format: "%02d:%02d:%02d", hour, minute, second)
        switch type {
        case "time": return clock
        case "datetime-local": return String(format: "%04d-%02d-%02dT", year, month, day) + clock
        case "month": return String(format: "%04d-%02d", year, month)
        case "week": return String(format: "%04d-W%02d", week.yearForWeekOfYear ?? year, week.weekOfYear ?? 1)
        default: return String(format: "%04d-%02d-%02d", year, month, day)
        }
    }

    static func formatted(_ date: Date, type: String, locale: Locale) -> String {
        switch type {
        case "time": date.formatted(.dateTime.hour().minute().locale(locale))
        case "datetime-local": date.formatted(.dateTime.year().month().day().hour().minute().locale(locale))
        case "month": date.formatted(.dateTime.year().month(.wide).locale(locale))
        case "week": date.formatted(.dateTime.week().year().locale(locale))
        default: date.formatted(.dateTime.year().month().day().locale(locale))
        }
    }

    static func components(_ type: String) -> DatePickerComponents {
        switch type {
        case "time": .hourAndMinute
        case "datetime-local": [.date, .hourAndMinute]
        default: .date
        }
    }
}

struct DateInputControl: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.locale) private var locale
    @State private var appeared = Date.now

    var body: some View {
        let type = node.attributes["type"]?.string ?? "date"
        if node.attributes["readonly"]?.isTrue == true {
            Text(
                DateInputs.date(node.attributes["value"]?.string, type: type).map { DateInputs.formatted($0, type: type, locale: locale) }
                    ?? ""
            )
            .textSelection(.enabled)
        } else if type == "month" {
            MonthInputControl(node: node)
        } else {
            let lower = DateInputs.date(node.attributes["min"]?.string, type: type) ?? .distantPast
            let picker = DatePicker(
                selection: Binding {
                    DateInputs.date(node.attributes["value"]?.string, type: type) ?? appeared
                } set: { date in
                    runtime.commit(node, "value", to: .string(DateInputs.string(date, type: type)))
                },
                in: lower...max(lower, DateInputs.date(node.attributes["max"]?.string, type: type) ?? .distantFuture),
                displayedComponents: DateInputs.components(type)
            ) {
                EmptyView()
            }
            .labelsHidden()
            switch node.attributes["variant"]?.string {
            case "compact": picker.datePickerStyle(.compact)
            case "graphical": picker.datePickerStyle(.graphical)
            #if !os(macOS)
                case "wheel": picker.datePickerStyle(.wheel)
            #endif
            default: picker
            }
        }
    }
}

struct MonthInputControl: View {
    let node: Node
    @Environment(SvelteRuntime.self) private var runtime
    @Environment(\.calendar) private var calendar

    var body: some View {
        let current = calendar.dateComponents(
            [.year, .month], from: DateInputs.date(node.attributes["value"]?.string, type: "month") ?? .now)
        let year = current.year ?? 2000
        let month = current.month ?? 1
        ViewThatFits(in: .horizontal) {
            HStack { pickers(year: year, month: month) }.fixedSize(horizontal: true, vertical: false)
            VStack(alignment: .leading) { pickers(year: year, month: month) }
        }
        .labelsHidden()
    }

    @ViewBuilder private func pickers(year: Int, month: Int) -> some View {
        Picker(
            selection: Binding {
                month
            } set: {
                update(year: year, month: $0)
            }
        ) {
            ForEach(1...12, id: \.self) { candidate in
                Text(calendar.monthSymbols[candidate - 1]).tag(candidate)
            }
        } label: {
            EmptyView()
        }
        Picker(
            selection: Binding {
                year
            } set: {
                update(year: $0, month: month)
            }
        ) {
            ForEach(years(around: year), id: \.self) { candidate in
                Text(String(candidate)).tag(candidate)
            }
        } label: {
            EmptyView()
        }
    }

    private func years(around year: Int) -> ClosedRange<Int> {
        let lower = DateInputs.date(node.attributes["min"]?.string, type: "month").map { calendar.component(.year, from: $0) }
        let upper = DateInputs.date(node.attributes["max"]?.string, type: "month").map { calendar.component(.year, from: $0) }
        let first = lower ?? year - 50
        return first...max(first, upper ?? year + 50)
    }

    private func update(year: Int, month: Int) {
        let date = calendar.date(from: DateComponents(year: year, month: month)) ?? .now
        runtime.commit(node, "value", to: .string(DateInputs.string(date, type: "month")))
    }
}
