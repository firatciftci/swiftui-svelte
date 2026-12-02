import Foundation

nonisolated struct SignalError: Error, Equatable {
    let message: String
}

nonisolated struct SignalInputs {
    var source: (Int) -> JSONValue?
    var environment: JSONValue
    var time: Double
}

nonisolated indirect enum SignalExpression: Equatable, Sendable {
    enum Binary: String, Sendable {
        case add = "+"
        case subtract = "-"
        case multiply = "*"
        case divide = "/"
        case remainder = "%"
        case power = "**"
        case less = "<"
        case lessOrEqual = "<="
        case greater = ">"
        case greaterOrEqual = ">="
        case equal = "==="
        case notEqual = "!=="
        case and = "&&"
        case or = "||"
        case coalesce = "??"
    }

    enum Unary: String, Sendable {
        case negate = "neg"
        case plus = "pos"
        case not = "!"
    }

    enum Function: String, Sendable {
        case abs, acos, acosh, asin, asinh, atan, atan2, atanh, cbrt, ceil, cos, cosh, exp, expm1, floor, hypot, log, log10, log1p,
            log2, max, min, pow, round, sign, sin, sinh, sqrt, tan, tanh, trunc

        var arity: Int? {
            switch self {
            case .hypot, .max, .min: nil
            case .atan2, .pow: 2
            default: 1
            }
        }
    }

    case literal(JSONValue)
    case source(Int, Array<String>)
    case environment(Array<String>)
    case time
    case param(Int)
    case binary(Binary, Self, Self)
    case unary(Unary, Self)
    case conditional(Self, Self, Self)
    case function(Function, Array<Self>)
    case clamp(Self, Self, Self)
    case interpolate(Self, Self, Self, Self)
    case object(Array<String>, Array<Self>)
    case array(Array<Self>)

    static let maximumDepth = 512

    init(parsing value: JSONValue, depth: Int = 1) throws(SignalError) {
        guard depth <= Self.maximumDepth else { throw SignalError(message: "nests more than \(Self.maximumDepth) levels deep") }
        guard case let .array(items) = value else {
            if case .object = value { throw SignalError(message: "has an object where an expression belongs") }
            self = .literal(value)
            return
        }
        guard case let .string(operation)? = items.first else { throw SignalError(message: "has an operation without a name") }
        let operands = Array(items.dropFirst())
        func operand(_ index: Int) throws(SignalError) -> Self {
            guard operands.indices.contains(index) else { throw SignalError(message: "has too few operands for \(operation)") }
            return try Self(parsing: operands[index], depth: depth + 1)
        }
        func count(_ expected: Int) throws(SignalError) {
            guard operands.count == expected else {
                throw SignalError(message: "gives \(operation) \(operands.count) operands instead of \(expected)")
            }
        }
        func index(_ position: Int) throws(SignalError) -> Int {
            guard operands.indices.contains(position), let index = operands[position].integer, index >= 0 else {
                throw SignalError(message: "has \(operation) without an index")
            }
            return index
        }
        func path(_ position: Int) throws(SignalError) -> Array<String> {
            guard operands.indices.contains(position), case let .string(text) = operands[position], !text.isEmpty else {
                throw SignalError(message: "has \(operation) without a field name")
            }
            return text.split(separator: ".").map(String.init)
        }
        switch operation {
        case "s":
            try count(2)
            self = .source(try index(0), try path(1))
        case "e":
            try count(1)
            self = .environment(try path(0))
        case "t":
            try count(0)
            self = .time
        case "p":
            try count(1)
            self = .param(try index(0))
        case "?":
            try count(3)
            self = .conditional(try operand(0), try operand(1), try operand(2))
        case "clamp":
            try count(3)
            self = .clamp(try operand(0), try operand(1), try operand(2))
        case "interpolate":
            try count(4)
            self = .interpolate(try operand(0), try operand(1), try operand(2), try operand(3))
        case "arr":
            var values: Array<Self> = []
            for position in operands.indices { values.append(try operand(position)) }
            self = .array(values)
        case "obj":
            guard operands.count.isMultiple(of: 2) else { throw SignalError(message: "has an object without a value for each key") }
            var keys: Array<String> = []
            var values: Array<Self> = []
            for position in stride(from: 0, to: operands.count, by: 2) {
                guard case let .string(key) = operands[position] else {
                    throw SignalError(message: "has an object key that isn't a string")
                }
                keys.append(key)
                values.append(try operand(position + 1))
            }
            self = .object(keys, values)
        default:
            var parsed: Array<Self> = []
            for position in operands.indices { parsed.append(try operand(position)) }
            self = try Self(operator: operation, parsed)
        }
    }

    private init(operator operation: String, _ operands: Array<Self>) throws(SignalError) {
        func count(_ expected: Int?) throws(SignalError) {
            guard let expected, operands.count != expected else { return }
            throw SignalError(message: "gives \(operation) \(operands.count) operands instead of \(expected)")
        }
        if let binary = Binary(rawValue: operation) {
            try count(2)
            self = .binary(binary, operands[0], operands[1])
        } else if let unary = Unary(rawValue: operation) {
            try count(1)
            self = .unary(unary, operands[0])
        } else if let function = Function(rawValue: operation) {
            try count(function.arity)
            self = .function(function, operands)
        } else {
            throw SignalError(message: "has an unknown operation \"\(operation)\"")
        }
    }

    var readsTime: Bool {
        switch self {
        case .time: true
        case .literal, .source, .environment, .param: false
        case let .binary(_, left, right): left.readsTime || right.readsTime
        case let .unary(_, operand): operand.readsTime
        case let .conditional(test, yes, no): test.readsTime || yes.readsTime || no.readsTime
        case let .function(_, operands), let .array(operands), let .object(_, operands): operands.contains(where: \.readsTime)
        case let .clamp(value, low, high): value.readsTime || low.readsTime || high.readsTime
        case let .interpolate(value, input, output, mode): [value, input, output, mode].contains(where: \.readsTime)
        }
    }

    var readsEnvironment: Bool {
        switch self {
        case .environment: true
        case .literal, .source, .time, .param: false
        case let .binary(_, left, right): left.readsEnvironment || right.readsEnvironment
        case let .unary(_, operand): operand.readsEnvironment
        case let .conditional(test, yes, no): test.readsEnvironment || yes.readsEnvironment || no.readsEnvironment
        case let .function(_, operands), let .array(operands), let .object(_, operands): operands.contains(where: \.readsEnvironment)
        case let .clamp(value, low, high): value.readsEnvironment || low.readsEnvironment || high.readsEnvironment
        case let .interpolate(value, input, output, mode): [value, input, output, mode].contains(where: \.readsEnvironment)
        }
    }
}

nonisolated enum SignalMath {
    static func number(_ value: JSONValue) throws(SignalError) -> Double {
        switch value {
        case let .number(number): number
        case let .bool(flag): flag ? 1 : 0
        case .null: 0
        case .string, .array, .object: throw SignalError(message: "expected a number, but found \(describe(value))")
        }
    }

    static func isTruthy(_ value: JSONValue) -> Bool {
        switch value {
        case let .number(number): number != 0 && !number.isNaN
        case let .string(text): !text.isEmpty
        case let .bool(flag): flag
        case .null: false
        case .array, .object: true
        }
    }

    static func describe(_ value: JSONValue) -> String {
        switch value {
        case .string: "a string"
        case .array: "an array"
        case .object: "an object"
        case .bool: "a boolean"
        case .number: "a number"
        case .null: "null"
        }
    }

    static func remainder(_ left: Double, _ right: Double) -> Double {
        left.truncatingRemainder(dividingBy: right)
    }

    static func power(_ base: Double, _ exponent: Double) -> Double {
        if exponent.isNaN { return .nan }
        if exponent == 0 { return 1 }
        if Swift.abs(base) == 1, exponent.isInfinite { return .nan }
        return Foundation.pow(base, exponent)
    }

    static func maximum(_ values: Array<Double>) -> Double {
        var result = -Double.infinity
        for value in values {
            if value.isNaN { return .nan }
            if value > result || (value == 0 && result == 0 && result.sign == .minus) { result = value }
        }
        return result
    }

    static func minimum(_ values: Array<Double>) -> Double {
        var result = Double.infinity
        for value in values {
            if value.isNaN { return .nan }
            if value < result || (value == 0 && result == 0 && value.sign == .minus) { result = value }
        }
        return result
    }

    static func round(_ value: Double) -> Double {
        guard value.isFinite else { return value }
        if value < 0, value >= -0.5 { return -0.0 }
        let floor = value.rounded(.down)
        return value - floor >= 0.5 ? floor + 1 : floor
    }

    static func sign(_ value: Double) -> Double {
        if value.isNaN || value == 0 { return value }
        return value > 0 ? 1 : -1
    }

    static func hypot(_ values: Array<Double>) -> Double {
        if values.contains(where: \.isInfinite) { return .infinity }
        if values.contains(where: \.isNaN) { return .nan }
        let largest = values.map(Swift.abs).max() ?? 0
        guard largest > 0 else { return 0 }
        var sum = 0.0
        for value in values {
            let scaled = value / largest
            sum += scaled * scaled
        }
        return largest * sum.squareRoot()
    }

    static func clamp(_ value: Double, _ low: Double, _ high: Double) -> Double {
        minimum([maximum([value, low]), high])
    }

    static func interpolate(_ value: Double, _ input: Array<Double>, _ output: Array<Double>, extends: Bool) -> Double {
        let count = Swift.min(input.count, output.count)
        if count == 0 { return .nan }
        if count == 1 { return output[0] }
        var index = 0
        while index < count - 2, value > input[index + 1] { index += 1 }
        if !extends {
            if value <= input[0] { return output[0] }
            if value >= input[count - 1] { return output[count - 1] }
        }
        let from = input[index]
        let to = input[index + 1]
        if to == from { return output[index + 1] }
        return output[index] + (value - from) / (to - from) * (output[index + 1] - output[index])
    }

    static func apply(_ function: SignalExpression.Function, _ values: Array<Double>) -> Double {
        let first = values.first ?? .nan
        switch function {
        case .abs: return Swift.abs(first)
        case .acos: return Foundation.acos(first)
        case .acosh: return Foundation.acosh(first)
        case .asin: return Foundation.asin(first)
        case .asinh: return Foundation.asinh(first)
        case .atan: return Foundation.atan(first)
        case .atan2: return Foundation.atan2(first, values.count > 1 ? values[1] : .nan)
        case .atanh: return Foundation.atanh(first)
        case .cbrt: return Foundation.cbrt(first)
        case .ceil: return first.rounded(.up)
        case .cos: return Foundation.cos(first)
        case .cosh: return Foundation.cosh(first)
        case .exp: return Foundation.exp(first)
        case .expm1: return Foundation.expm1(first)
        case .floor: return first.rounded(.down)
        case .hypot: return hypot(values)
        case .log: return Foundation.log(first)
        case .log10: return Foundation.log10(first)
        case .log1p: return Foundation.log1p(first)
        case .log2: return Foundation.log2(first)
        case .max: return maximum(values)
        case .min: return minimum(values)
        case .pow: return power(first, values.count > 1 ? values[1] : .nan)
        case .round: return round(first)
        case .sign: return sign(first)
        case .sin: return Foundation.sin(first)
        case .sinh: return Foundation.sinh(first)
        case .sqrt: return first.squareRoot()
        case .tan: return Foundation.tan(first)
        case .tanh: return Foundation.tanh(first)
        case .trunc: return first.rounded(.towardZero)
        }
    }

    static func settled(_ value: JSONValue) -> JSONValue {
        switch value {
        case let .number(number): number.isFinite ? .number(number == 0 ? 0 : number) : .null
        case let .array(items): .array(items.map(settled))
        case let .object(fields): .object(fields.mapValues(settled))
        case .null, .bool, .string: value
        }
    }

    static func lookup(_ value: JSONValue?, _ path: Array<String>) -> JSONValue {
        var current = value ?? .null
        for key in path {
            guard case let .object(fields) = current else { return .null }
            current = fields[key] ?? .null
        }
        return current
    }
}
