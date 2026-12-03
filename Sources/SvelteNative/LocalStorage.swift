import Foundation
import Synchronization

nonisolated final class LocalStorage {
    let name: String
    let group: String?
    private let domain: String
    private let defaults: UserDefaults
    private let prefix: String
    private var known: [String: String] = [:]

    init(name: String, group: String? = nil) {
        self.name = name
        self.group = group
        domain = Self.domain(for: name)
        defaults = group.flatMap(UserDefaults.init(suiteName:)) ?? UserDefaults(suiteName: domain) ?? .standard
        prefix = group == nil ? "" : "\(domain)."
    }

    static func domain(for name: String) -> String {
        "SvelteNative.localStorage.\(name)"
    }

    static func items(of name: String, in group: String) -> [String: String] {
        let prefix = "\(domain(for: name))."
        var items: [String: String] = [:]
        for (key, value) in UserDefaults(suiteName: group)?.dictionaryRepresentation() ?? [:] where key.hasPrefix(prefix) {
            if let value = value as? String { items[String(key.dropFirst(prefix.count))] = value }
        }
        return items
    }

    static func stored(_ name: String, group: String?) -> [String: String] {
        if let group {
            items(of: name, in: group)
        } else {
            (UserDefaults.standard.persistentDomain(forName: domain(for: name)) ?? [:]).compactMapValues { $0 as? String }
        }
    }

    func load() -> String {
        known = Self.stored(name, group: group)
        guard let data = try? JSONEncoder().encode(known) else { return "{}" }
        return String(bytes: data, encoding: .utf8) ?? "{}"
    }

    func forget() {
        known = [:]
    }

    func save(_ json: String) {
        guard let items = try? JSONDecoder().decode([String: String].self, from: Data(json.utf8)) else { return }
        for (key, value) in items where known[key] != value { defaults.set(value, forKey: prefix + key) }
        for key in known.keys where items[key] == nil { defaults.removeObject(forKey: prefix + key) }
        known = items
    }
}

nonisolated struct LiveEngine: Sendable {
    weak var engine: ScriptEngine?
    let name: String
    let group: String?
}

extension ScriptEngine {
    nonisolated static let live = Mutex<[ObjectIdentifier: LiveEngine]>([:])

    nonisolated static func sharing(_ name: String, group: String?) -> Array<ScriptEngine> {
        live.withLock { live in live.values.filter { $0.name == name && $0.group == group }.compactMap(\.engine) }
    }

    func forgetStorage() {
        if let hook = context?.objectForKeyedSubscript("__svelteStorageCleared"), !hook.isUndefined {
            hook.call(withArguments: [])
        }
        storage.forget()
        indexedDB.close()
    }
}

extension SvelteRuntime {
    public nonisolated static func storageName(for source: SvelteSource) -> String {
        let name = source.url.deletingPathExtension().lastPathComponent
        return name.isEmpty || name == "/" ? "app" : name
    }

    public nonisolated static func clearStorage(_ name: String, appGroup: String? = nil) {
        for engine in ScriptEngine.sharing(name, group: appGroup) { engine.sync { $0.forgetStorage() } }
        if let appGroup {
            let defaults = UserDefaults(suiteName: appGroup)
            for key in LocalStorage.items(of: name, in: appGroup).keys {
                defaults?.removeObject(forKey: "\(LocalStorage.domain(for: name)).\(key)")
            }
        } else {
            UserDefaults.standard.removePersistentDomain(forName: LocalStorage.domain(for: name))
        }
        IndexedDBStore.remove(name, group: appGroup)
    }
}
