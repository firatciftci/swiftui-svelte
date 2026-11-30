import Foundation

struct FieldFormat {
    enum Commit: Equatable {
        case value(JSONValue)
        case cleared
        case rejected
    }

    let traits: [String: JSONValue]
    private let format: (JSONValue) -> String?
    private let parse: (String) -> JSONValue?

    init(_ value: JSONValue?, locale: Locale) {
        switch value {
        case .string("url"):
            self.init(urls: ())
        case .string("name"):
            self.init(names: PersonNameComponents.FormatStyle(style: .medium, locale: locale))
        case .string("integer"):
            self.init(numbers: FloatingPointFormatStyle<Double>.number.precision(.fractionLength(0)).locale(locale))
        case .string("percent"):
            self.init(numbers: FloatingPointFormatStyle<Double>.Percent.percent.locale(locale))
        case let .object(options):
            if let code = options["currency"]?.string {
                self.init(numbers: FloatingPointFormatStyle<Double>.Currency(code: code, locale: locale))
            } else {
                self.init(numbers: FloatingPointFormatStyle<Double>.number.locale(locale))
            }
        default:
            self.init(numbers: FloatingPointFormatStyle<Double>.number.locale(locale))
        }
    }

    private init<Style: ParseableFormatStyle>(numbers style: Style) where Style.FormatInput == Double, Style.FormatOutput == String {
        let letters = Set(style.format(1234.5).unicodeScalars.filter(CharacterSet.letters.contains))
        traits = ["keyboard": "numbersAndPunctuation"]
        format = { $0.number.map(style.format) }
        parse = { text in
            guard !text.unicodeScalars.contains(where: { CharacterSet.letters.contains($0) && !letters.contains($0) }) else { return nil }
            return (try? style.parseStrategy.parse(text)).map(JSONValue.number)
        }
    }

    private init(urls _: Void) {
        let strategy = URL.ParseStrategy(scheme: .required, host: .required)
        traits = ["keyboard": "url", "contenttype": "url", "autocapitalize": "never", "autocorrect": false]
        format = \.string
        parse = { text in
            guard !text.contains(where: \.isWhitespace),
                let url = (try? strategy.parse(text)) ?? (text.contains("://") ? nil : try? strategy.parse("https://\(text)"))
            else { return nil }
            return .string(url.absoluteString)
        }
    }

    private static let nameParts: Array<(String, WritableKeyPath<PersonNameComponents, String?>)> = [
        ("namePrefix", \.namePrefix), ("givenName", \.givenName), ("middleName", \.middleName), ("familyName", \.familyName),
        ("nameSuffix", \.nameSuffix), ("nickname", \.nickname),
    ]

    private init(names style: PersonNameComponents.FormatStyle) {
        traits = ["contenttype": "name", "autocapitalize": "words"]
        format = { value in
            guard case let .object(parts) = value else { return nil }
            var name = PersonNameComponents()
            for (key, path) in Self.nameParts { name[keyPath: path] = parts[key]?.string }
            return style.format(name)
        }
        parse = { text in
            guard let name = try? style.parseStrategy.parse(text) else { return nil }
            var parts: [String: JSONValue] = [:]
            for (key, path) in Self.nameParts {
                if let part = name[keyPath: path], !part.isEmpty { parts[key] = .string(part) }
            }
            return parts.isEmpty ? nil : .object(parts)
        }
    }

    func string(_ value: JSONValue?) -> String {
        value.flatMap(format) ?? ""
    }

    func commit(_ text: String) -> Commit {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .cleared }
        return parse(trimmed).map(Commit.value) ?? .rejected
    }
}
