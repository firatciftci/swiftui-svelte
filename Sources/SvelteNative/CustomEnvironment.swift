import SwiftUI

extension EnvironmentValues {
    @Entry var svelteCustomEnvironment: [String: JSONValue] = [:]
}

extension View {
    public func svelteEnvironment<Value: Encodable>(_ key: KeyPath<EnvironmentValues, Value>, as name: String) -> some View {
        modifier(CustomEnvironmentValue(key: key, name: name))
    }
}

private struct CustomEnvironmentValue<Value: Encodable>: ViewModifier {
    let name: String
    @Environment private var value: Value
    @Environment(\.svelteCustomEnvironment) private var custom

    init(key: KeyPath<EnvironmentValues, Value>, name: String) {
        _value = Environment(key)
        self.name = name
    }

    func body(content: Content) -> some View {
        var values = custom
        values[name] = (try? BridgeJSON.encoder().encode(value)).flatMap { try? JSONDecoder().decode(JSONValue.self, from: $0) }
        return content.environment(\.svelteCustomEnvironment, values)
    }
}
