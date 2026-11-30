import Foundation

struct NumberText {
    enum Commit: Equatable {
        case number(Double)
        case cleared
        case rejected
    }

    private let format: (Double) -> String
    private let parse: (String) -> Double?
    private let letters: Set<Unicode.Scalar>

    init(_ value: JSONValue?, locale: Locale) {
        switch value {
        case .string("integer"):
            self.init(FloatingPointFormatStyle<Double>.number.precision(.fractionLength(0)).locale(locale))
        case .string("percent"):
            self.init(FloatingPointFormatStyle<Double>.Percent.percent.locale(locale))
        case let .object(options):
            if let code = options["currency"]?.string {
                self.init(FloatingPointFormatStyle<Double>.Currency(code: code, locale: locale))
            } else {
                self.init(FloatingPointFormatStyle<Double>.number.locale(locale))
            }
        default:
            self.init(FloatingPointFormatStyle<Double>.number.locale(locale))
        }
    }

    private init<Style: ParseableFormatStyle>(_ style: Style) where Style.FormatInput == Double, Style.FormatOutput == String {
        format = { style.format($0) }
        parse = { try? style.parseStrategy.parse($0) }
        letters = Set(style.format(1234.5).unicodeScalars.filter(CharacterSet.letters.contains))
    }

    func string(_ number: Double?) -> String {
        number.map(format) ?? ""
    }

    func commit(_ text: String) -> Commit {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .cleared }
        let hasForeignLetter = trimmed.unicodeScalars.contains { CharacterSet.letters.contains($0) && !letters.contains($0) }
        if hasForeignLetter { return .rejected }
        return parse(trimmed).map(Commit.number) ?? .rejected
    }
}
