import Foundation

struct NumberField {
    enum Commit: Equatable {
        case value(JSONValue)
        case cleared
        case rejected
    }

    static let supportedOptions: Set<String> = ["style", "currency", "minimumFractionDigits", "maximumFractionDigits"]
    static let supportedStyles: Set<String> = ["decimal", "percent", "currency"]

    static func unsupportedOptions(_ format: JSONValue) -> Array<String> {
        guard case let .object(options) = format else { return [] }
        var unsupported = options.keys.filter { !supportedOptions.contains($0) }.sorted()
        if let style = options["style"]?.string, !supportedStyles.contains(style) { unsupported.append("style") }
        return unsupported
    }

    private let display: (Double) -> String
    private let parse: (String) -> Double?
    private let letters: Set<Unicode.Scalar>

    init(locale: Locale, format: JSONValue? = nil) {
        let options: [String: JSONValue] =
            if case let .object(object) = format { object } else { [:] }
        let fraction = Self.fractionLength(options)
        switch options["style"]?.string {
        case "percent":
            let style = FloatingPointFormatStyle<Double>.Percent.percent.locale(locale)
            self.init(fraction.map { style.precision(.fractionLength($0)) } ?? style)
        case "currency" where options["currency"]?.string != nil:
            let style = FloatingPointFormatStyle<Double>.Currency(code: options["currency"]?.string ?? "", locale: locale)
            self.init(fraction.map { style.precision(.fractionLength($0)) } ?? style)
        default:
            let style = FloatingPointFormatStyle<Double>.number.locale(locale)
            self.init(fraction.map { style.precision(.fractionLength($0)) } ?? style)
        }
    }

    private init<Style: ParseableFormatStyle>(_ style: Style) where Style.FormatInput == Double, Style.FormatOutput == String {
        display = style.format
        parse = { try? style.parseStrategy.parse($0) }
        letters = Set(style.format(1234.5).unicodeScalars.filter(CharacterSet.letters.contains))
    }

    private static func fractionLength(_ options: [String: JSONValue]) -> ClosedRange<Int>? {
        let minimum = options["minimumFractionDigits"]?.integer
        let maximum = options["maximumFractionDigits"]?.integer
        guard minimum != nil || maximum != nil else { return nil }
        let lower = min(max(minimum ?? 0, 0), 20)
        return lower...max(lower, min(maximum ?? 20, 20))
    }

    func string(_ value: JSONValue?) -> String {
        value?.number.map(display) ?? ""
    }

    func apply(_ draft: String, to node: Node, _ runtime: SvelteRuntime) -> String? {
        switch commit(draft) {
        case let .value(value):
            report(isBadInput: false, on: node, runtime)
            runtime.commit(node, "value", to: value)
            return string(value)
        case .cleared:
            report(isBadInput: false, on: node, runtime)
            if let current = node.attributes["value"], current != .null { runtime.commit(node, "value", to: .null) }
            return ""
        case .rejected:
            report(isBadInput: true, on: node, runtime)
            return nil
        }
    }

    func shown(on node: Node, _ runtime: SvelteRuntime) -> String {
        report(isBadInput: false, on: node, runtime)
        return string(node.attributes["value"])
    }

    private func report(isBadInput: Bool, on node: Node, _ runtime: SvelteRuntime) {
        guard node.isBadInput != isBadInput else { return }
        node.isBadInput = isBadInput
        runtime.dispatch(node.id, "badinput", .bool(isBadInput))
    }

    func commit(_ text: String) -> Commit {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .cleared }
        guard !trimmed.unicodeScalars.contains(where: { CharacterSet.letters.contains($0) && !letters.contains($0) }),
            let number = parse(trimmed)
        else { return .rejected }
        return .value(.number(number))
    }
}
