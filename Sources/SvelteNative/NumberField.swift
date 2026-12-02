import Foundation

struct NumberField {
    enum Commit: Equatable {
        case value(JSONValue)
        case cleared
        case rejected
    }

    private let style: FloatingPointFormatStyle<Double>
    private let letters: Set<Unicode.Scalar>

    init(locale: Locale) {
        style = FloatingPointFormatStyle<Double>.number.locale(locale)
        letters = Set(style.format(1234.5).unicodeScalars.filter(CharacterSet.letters.contains))
    }

    func string(_ value: JSONValue?) -> String {
        value?.number.map(style.format) ?? ""
    }

    func commit(_ text: String) -> Commit {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .cleared }
        guard !trimmed.unicodeScalars.contains(where: { CharacterSet.letters.contains($0) && !letters.contains($0) }),
            let number = try? style.parseStrategy.parse(trimmed)
        else { return .rejected }
        return .value(.number(number))
    }
}
