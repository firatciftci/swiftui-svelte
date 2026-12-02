import Foundation

nonisolated struct SignalBinding: Equatable, Sendable {
    indirect enum Param: Equatable, Sendable {
        case value(JSONValue)
        case binding(SignalBinding)
    }

    static let maximumNesting = 64

    let expression: SignalExpression
    let sources: Array<Int>
    let params: Array<Param>

    static func isBinding(_ value: JSONValue) -> Bool {
        guard case let .object(fields) = value else { return false }
        return fields["$derive"] != nil
    }

    init(parsing value: JSONValue, depth: Int = 1) throws(SignalError) {
        guard depth <= Self.maximumNesting else { throw SignalError(message: "nests more than \(Self.maximumNesting) bindings") }
        guard case let .object(fields) = value, let expression = fields["$derive"] else {
            throw SignalError(message: "isn't a binding")
        }
        self.expression = try SignalExpression(parsing: expression)
        var sources: Array<Int> = []
        if case let .array(ids)? = fields["sources"] {
            for id in ids {
                guard let id = id.integer else { throw SignalError(message: "has a source that isn't a number") }
                sources.append(id)
            }
        }
        self.sources = sources
        var params: Array<Param> = []
        if case let .array(values)? = fields["params"] {
            for value in values {
                params.append(Self.isBinding(value) ? .binding(try Self(parsing: value, depth: depth + 1)) : .value(value))
            }
        }
        self.params = params
    }

    var sourceIDs: Set<Int> {
        var found = Set(sources)
        for case let .binding(binding) in params { found.formUnion(binding.sourceIDs) }
        return found
    }

    var readsTime: Bool {
        expression.readsTime || params.contains { if case let .binding(binding) = $0 { binding.readsTime } else { false } }
    }

    var readsEnvironment: Bool {
        expression.readsEnvironment
            || params.contains { if case let .binding(binding) = $0 { binding.readsEnvironment } else { false } }
    }

    func value(_ inputs: SignalInputs) throws(SignalError) -> JSONValue {
        SignalMath.settled(try evaluate(expression, inputs))
    }

    private func evaluate(_ expression: SignalExpression, _ inputs: SignalInputs) throws(SignalError) -> JSONValue {
        switch expression {
        case let .literal(value):
            return value
        case let .source(index, path):
            guard sources.indices.contains(index) else { throw SignalError(message: "reads a source that the binding lacks") }
            return SignalMath.lookup(inputs.source(sources[index]), path)
        case let .environment(path):
            return SignalMath.lookup(inputs.environment, path)
        case .time:
            return .number(inputs.time)
        case let .param(index):
            guard params.indices.contains(index) else { throw SignalError(message: "reads a parameter that the binding lacks") }
            switch params[index] {
            case let .value(value): return value
            case let .binding(binding): return try binding.evaluate(binding.expression, inputs)
            }
        case let .conditional(test, yes, no):
            return SignalMath.isTruthy(try evaluate(test, inputs)) ? try evaluate(yes, inputs) : try evaluate(no, inputs)
        case let .unary(operation, operand):
            let value = try evaluate(operand, inputs)
            switch operation {
            case .not: return .bool(!SignalMath.isTruthy(value))
            case .negate: return .number(-(try SignalMath.number(value)))
            case .plus: return .number(try SignalMath.number(value))
            }
        case let .binary(operation, left, right):
            return try binary(operation, left, right, inputs)
        case let .function(function, operands):
            var values: Array<Double> = []
            for operand in operands { values.append(try SignalMath.number(try evaluate(operand, inputs))) }
            return .number(SignalMath.apply(function, values))
        case let .clamp(value, low, high):
            return .number(
                SignalMath.clamp(
                    try SignalMath.number(try evaluate(value, inputs)), try SignalMath.number(try evaluate(low, inputs)),
                    try SignalMath.number(try evaluate(high, inputs))))
        case let .interpolate(value, input, output, mode):
            return .number(
                SignalMath.interpolate(
                    try SignalMath.number(try evaluate(value, inputs)), try numbers(try evaluate(input, inputs)),
                    try numbers(try evaluate(output, inputs)), extends: try evaluate(mode, inputs) == .string("extend")))
        case let .object(keys, values):
            var fields: [String: JSONValue] = [:]
            for (key, value) in zip(keys, values) { fields[key] = try evaluate(value, inputs) }
            return .object(fields)
        case let .array(values):
            var items: Array<JSONValue> = []
            for value in values { items.append(try evaluate(value, inputs)) }
            return .array(items)
        }
    }

    private func numbers(_ value: JSONValue) throws(SignalError) -> Array<Double> {
        guard case let .array(items) = value else { throw SignalError(message: "expected an array of numbers") }
        var values: Array<Double> = []
        for item in items { values.append(try SignalMath.number(item)) }
        return values
    }

    private func binary(
        _ operation: SignalExpression.Binary, _ left: SignalExpression, _ right: SignalExpression, _ inputs: SignalInputs
    ) throws(SignalError) -> JSONValue {
        let first = try evaluate(left, inputs)
        switch operation {
        case .and: return SignalMath.isTruthy(first) ? try evaluate(right, inputs) : first
        case .or: return SignalMath.isTruthy(first) ? first : try evaluate(right, inputs)
        case .coalesce: return first == .null ? try evaluate(right, inputs) : first
        default: break
        }
        let second = try evaluate(right, inputs)
        switch operation {
        case .equal: return .bool(try Self.equals(first, second))
        case .notEqual: return .bool(!(try Self.equals(first, second)))
        case .add:
            if case let .string(a) = first, case let .string(b) = second { return .string(a + b) }
            return .number(try SignalMath.number(first) + SignalMath.number(second))
        case .less, .lessOrEqual, .greater, .greaterOrEqual:
            return .bool(try Self.compare(operation, first, second))
        default:
            let a = try SignalMath.number(first)
            let b = try SignalMath.number(second)
            return switch operation {
            case .subtract: .number(a - b)
            case .multiply: .number(a * b)
            case .divide: .number(a / b)
            case .remainder: .number(SignalMath.remainder(a, b))
            default: .number(SignalMath.power(a, b))
            }
        }
    }

    private static func equals(_ left: JSONValue, _ right: JSONValue) throws(SignalError) -> Bool {
        switch (left, right) {
        case (.array, _), (.object, _), (_, .array), (_, .object):
            throw SignalError(message: "=== compares numbers, strings, booleans, and null")
        case let (.number(a), .number(b)): return a == b
        default: return left == right
        }
    }

    private static func compare(
        _ operation: SignalExpression.Binary, _ left: JSONValue, _ right: JSONValue
    ) throws(SignalError) -> Bool {
        if case let .string(a) = left, case let .string(b) = right {
            let first = Array(a.utf16)
            let second = Array(b.utf16)
            return switch operation {
            case .less: first.lexicographicallyPrecedes(second)
            case .lessOrEqual: !second.lexicographicallyPrecedes(first)
            case .greater: second.lexicographicallyPrecedes(first)
            default: !first.lexicographicallyPrecedes(second)
            }
        }
        let a = try SignalMath.number(left)
        let b = try SignalMath.number(right)
        return switch operation {
        case .less: a < b
        case .lessOrEqual: a <= b
        case .greater: a > b
        default: a >= b
        }
    }
}
