import SwiftUI

nonisolated enum CSSWrap: Equatable {
    case off
    case wrap
    case reverse
}

nonisolated indirect enum GridTrack: Equatable {
    case points(CGFloat)
    case percent(CGFloat)
    case flex(CGFloat)
    case auto
    case minContent
    case maxContent
    case minmax(Self, Self)

    init?(_ text: String) {
        let value = text.trimmingCharacters(in: .whitespaces)
        if value == "auto" {
            self = .auto
        } else if value == "min-content" {
            self = .minContent
        } else if value == "max-content" {
            self = .maxContent
        } else if value.hasPrefix("minmax("), value.hasSuffix(")") {
            let parts = GridTemplate.arguments(String(value.dropFirst(7).dropLast()))
            guard parts.count == 2, let minimum = Self(parts[0]), let maximum = Self(parts[1]) else { return nil }
            self = .minmax(minimum, maximum)
        } else if value.hasSuffix("fr"), let factor = Double(value.dropLast(2)), factor >= 0 {
            self = .flex(CGFloat(factor))
        } else if value.hasSuffix("%"), let percent = Double(value.dropLast()) {
            self = .percent(CGFloat(percent / 100))
        } else if let points = Double(value.hasSuffix("px") ? String(value.dropLast(2)) : value), points.isFinite {
            self = .points(CGFloat(points))
        } else {
            return nil
        }
    }
}

nonisolated struct GridTemplate: Equatable {
    enum Run: Equatable {
        case track(GridTrack)
        case repeated(Int, Array<GridTrack>)
        case autoFill(Array<GridTrack>)
        case autoFit(Array<GridTrack>)
    }

    var runs: Array<Run> = []

    init(_ text: String?) {
        guard let text else { return }
        for token in Self.tokens(text) where !token.hasPrefix("[") {
            if token.hasPrefix("repeat("), token.hasSuffix(")") {
                let arguments = Self.arguments(String(token.dropFirst(7).dropLast()))
                guard arguments.count >= 2 else { continue }
                let tracks = arguments.dropFirst().flatMap { Self.tokens($0) }.compactMap(GridTrack.init)
                switch arguments[0].trimmingCharacters(in: .whitespaces) {
                case "auto-fill": runs.append(.autoFill(tracks))
                case "auto-fit": runs.append(.autoFit(tracks))
                default:
                    if let count = Int(arguments[0].trimmingCharacters(in: .whitespaces)), count > 0 {
                        runs.append(.repeated(count, tracks))
                    }
                }
            } else if let track = GridTrack(token) {
                runs.append(.track(track))
            }
        }
    }

    func expand(inner: CGFloat?, gap: CGFloat) -> (tracks: Array<GridTrack>, collapsible: Set<Int>) {
        var tracks: Array<GridTrack> = []
        var collapsible: Set<Int> = []
        for run in runs {
            switch run {
            case let .track(track):
                tracks.append(track)
            case let .repeated(count, group):
                for _ in 0..<count { tracks.append(contentsOf: group) }
            case let .autoFill(group), let .autoFit(group):
                let count = Self.repetitions(group, inner: inner, gap: gap)
                let isFit = if case .autoFit = run { true } else { false }
                for _ in 0..<count {
                    if isFit { collapsible.formUnion(tracks.count..<(tracks.count + group.count)) }
                    tracks.append(contentsOf: group)
                }
            }
        }
        return (tracks, collapsible)
    }

    private static func repetitions(_ group: Array<GridTrack>, inner: CGFloat?, gap: CGFloat) -> Int {
        guard let inner, let minimum = minimumOf(group), minimum > 0 else { return 1 }
        return max(1, Int(((inner + gap) / (minimum + gap)).rounded(.down)))
    }

    private static func minimumOf(_ group: Array<GridTrack>) -> CGFloat? {
        guard group.count == 1, case let .minmax(.points(minimum), _)? = group.first else { return nil }
        return minimum
    }

    static func tokens(_ text: String) -> Array<String> {
        splitTopLevel(text) { $0 == " " || $0 == "\t" || $0 == "\n" }
    }

    static func arguments(_ text: String) -> Array<String> {
        splitTopLevel(text) { $0 == "," }
    }

    private static func splitTopLevel(_ text: String, _ isSeparator: (Character) -> Bool) -> Array<String> {
        var parts: Array<String> = []
        var current = ""
        var depth = 0
        for character in text {
            if character == "(" { depth += 1 }
            if character == ")" { depth -= 1 }
            if depth == 0, isSeparator(character) {
                if !current.isEmpty { parts.append(current) }
                current = ""
            } else {
                current.append(character)
            }
        }
        if !current.isEmpty { parts.append(current) }
        return parts
    }
}

nonisolated enum CSSFlow: Equatable {
    case row
    case column
}

nonisolated struct CSSContainer: Equatable {
    var isGrid = false
    var vertical = false
    var reverse = false
    var wrap = CSSWrap.off
    var justify = CSSDistribution.stretch
    var alignContent = CSSDistribution.stretch
    var alignItems = CSSAlignment.stretch
    var justifyItems = CSSAlignment.stretch
    var columnGap: CGFloat = 0
    var rowGap: CGFloat = 0
    var columns = GridTemplate(nil)
    var rows = GridTemplate(nil)
    var autoColumns = GridTrack.auto
    var autoRows = GridTrack.auto
    var flow = CSSFlow.row
    var isDense = false

    init(isGrid: Bool = false, vertical: Bool = false) {
        self.isGrid = isGrid
        self.vertical = vertical
    }

    init(_ attributes: [String: JSONValue], vertical: Bool) {
        isGrid = attributes["grid"]?.isTrue == true
        self.vertical = vertical
        reverse = attributes["reverse"]?.isTrue == true
        switch attributes["wrap"]?.string {
        case "wrap": wrap = .wrap
        case "reverse": wrap = .reverse
        default: wrap = .off
        }
        justify = CSSDistribution(attributes["justify"]?.string) ?? .stretch
        alignContent = CSSDistribution(attributes["aligncontent"]?.string) ?? .stretch
        alignItems = CSSAlignment(attributes["alignment"]?.string) ?? .stretch
        justifyItems = CSSAlignment(attributes["justifyitems"]?.string) ?? .stretch
        let spacing = attributes["spacing"]?.number.map { CGFloat($0) } ?? 0
        columnGap = attributes["columngap"]?.number.map { CGFloat($0) } ?? spacing
        rowGap = attributes["rowgap"]?.number.map { CGFloat($0) } ?? spacing
        columns = GridTemplate(attributes["gridcolumns"]?.string)
        rows = GridTemplate(attributes["gridrows"]?.string)
        autoColumns = attributes["gridautocolumns"]?.string.flatMap(GridTrack.init) ?? .auto
        autoRows = attributes["gridautorows"]?.string.flatMap(GridTrack.init) ?? .auto
        let flowTokens = GridTemplate.tokens(attributes["gridflow"]?.string ?? "")
        flow = flowTokens.contains("column") ? .column : .row
        isDense = flowTokens.contains("dense")
    }
}
