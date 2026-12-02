import Foundation

struct Snapshot {
    static let format = 1

    let component: String
    let props: JSONValue
    let keys: Array<String>
    let variants: Array<[String: JSONValue]>
    let commits: Array<Substring>

    static func file(beside bundle: URL) -> URL {
        bundle.deletingPathExtension().appendingPathExtension("snapshot")
    }

    init?(beside bundle: URL, storage: [String: String]) {
        guard bundle.isFileURL, let data = try? Data(contentsOf: Self.file(beside: bundle)), let text = String(bytes: data, encoding: .utf8)
        else { return nil }
        self.init(text, bundleBytes: Self.size(of: bundle), storage: storage)
    }

    init?(_ text: String, bundleBytes: Int?, storage: [String: String]) {
        var lines = text.split(separator: "\n")
        guard !lines.isEmpty, case let .object(header)? = try? JSONValue(parsing: String(lines.removeFirst())),
            header["format"]?.integer == Self.format, header["protocol"]?.integer == NodeStore.protocolVersion,
            case let .object(bundle)? = header["bundle"], bundle["bytes"]?.integer == bundleBytes,
            let component = header["component"]?.string, let props = header["props"],
            case let .array(keys)? = header["keys"], case let .array(variants)? = header["variants"], variants.count == lines.count,
            Self.matches(storage, header["storage"])
        else { return nil }
        self.component = component
        self.props = props
        self.keys = keys.compactMap(\.string)
        self.variants = variants.map { variant in
            if case let .object(values) = variant { values } else { [:] }
        }
        commits = lines
    }

    func commit(for component: String, props: JSONValue, environment: [String: JSONValue], localization: String?) -> String? {
        guard component == self.component, props == self.props else { return nil }
        let index =
            variants.firstIndex { variant in
                keys.allSatisfy { key in
                    key == "localization" ? variant[key]?.string == localization : variant[key] == environment[key]
                }
            }
            ?? variants.firstIndex { variant in
                keys.allSatisfy { key in
                    key == "localization"
                        ? Self.language(of: variant[key]?.string) == Self.language(of: localization) : variant[key] == environment[key]
                }
            }
        return index.map { String(commits[$0]) }
    }

    private static func language(of identifier: String?) -> String? {
        identifier.flatMap { Locale(identifier: $0).language.languageCode?.identifier }
    }

    private static func size(of url: URL) -> Int? {
        (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize
    }

    private static func matches(_ storage: [String: String], _ allowed: JSONValue?) -> Bool {
        guard case let .object(keys)? = allowed else { return false }
        for (key, values) in keys {
            guard case let .array(values) = values else { return false }
            let current = storage[key].map(JSONValue.string) ?? .null
            if !values.contains(current) { return false }
        }
        return true
    }
}
