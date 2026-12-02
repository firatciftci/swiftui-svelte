import Metal
import SwiftUI

struct ShaderSpec: Equatable {
    enum Kind: String {
        case color, distortion, layer
    }

    enum Value: Equatable {
        case float(Double)
        case float2(Double, Double)
        case float3(Double, Double, Double)
        case float4(Double, Double, Double, Double)
        case color(String)
        case floats(Array<Double>)
        case time
        case bounds
    }

    let function: String
    let type: Kind
    let arguments: Array<Value>
    let maxSampleOffset: CGSize
    let library: String?

    var usesTime: Bool { arguments.contains(.time) }
}

extension ShaderSpec {
    init?(_ value: JSONValue?) {
        guard case let .object(fields) = value, let function = fields["function"]?.string, !function.isEmpty else { return nil }
        var type = Kind.color
        if let name = fields["type"] {
            guard let kind = name.string.flatMap(Kind.init(rawValue:)) else { return nil }
            type = kind
        }
        var arguments: Array<Value> = []
        if let list = fields["arguments"] {
            guard case let .array(items) = list else { return nil }
            for item in items {
                guard let argument = Value(item) else { return nil }
                arguments.append(argument)
            }
        }
        self.init(
            function: function, type: type, arguments: arguments, maxSampleOffset: Self.size(fields["maxSampleOffset"]),
            library: fields["library"]?.string)
    }

    private static func size(_ value: JSONValue?) -> CGSize {
        if let side = value?.number { return CGSize(width: side, height: side) }
        guard case let .object(fields) = value else { return .zero }
        return CGSize(width: fields["width"]?.number ?? 0, height: fields["height"]?.number ?? 0)
    }
}

extension ShaderSpec.Value {
    init?(_ value: JSONValue) {
        switch value {
        case let .number(number): self = .float(number)
        case let .string(name) where name == "time": self = .time
        case let .string(name) where name == "bounds": self = .bounds
        case let .array(items):
            guard let numbers = Self.numbers(items) else { return nil }
            switch numbers.count {
            case 2: self = .float2(numbers[0], numbers[1])
            case 3: self = .float3(numbers[0], numbers[1], numbers[2])
            case 4: self = .float4(numbers[0], numbers[1], numbers[2], numbers[3])
            default: return nil
            }
        case let .object(fields):
            if let name = fields["color"]?.string, Palette.color(name) != nil {
                self = .color(name)
            } else if case let .array(items) = fields["floats"], let numbers = Self.numbers(items) {
                self = .floats(numbers)
            } else {
                return nil
            }
        default: return nil
        }
    }

    private static func numbers(_ items: Array<JSONValue>) -> Array<Double>? {
        var numbers: Array<Double> = []
        for item in items {
            guard let number = item.number else { return nil }
            numbers.append(number)
        }
        return numbers
    }
}

enum Shaders {
    private static var functionNames: [URL: Set<String>] = [:]
    private(set) static var libraries: [String: URL] = [:]

    @ViewBuilder static func apply(_ content: some View, _ spec: ShaderSpec, time: Double, in bundle: Bundle) -> some View {
        if let shader = shader(spec, time: time, in: bundle) {
            switch spec.type {
            case .color: content.colorEffect(shader)
            case .distortion: content.distortionEffect(shader, maxSampleOffset: spec.maxSampleOffset)
            case .layer: content.layerEffect(shader, maxSampleOffset: spec.maxSampleOffset)
            }
        } else {
            content
        }
    }

    static func problem(_ spec: ShaderSpec, in bundle: Bundle) -> String? {
        let file = "\(spec.library ?? "default").metallib"
        guard let url = url(of: spec.library, in: bundle) else {
            return spec.library == nil
                ? "needs a Metal function, but the app has no default.metallib, so the element draws without the shader. Add a .metal file with a [[ stitchable ]] function named \(spec.function) to the app target."
                : "needs \(file), which isn't in the app bundle, so the element draws without the shader. Add that Metal library to the app target, or leave out library to use default.metallib."
        }
        guard let names = names(in: url), !names.contains(spec.function) else { return nil }
        return
            "names a function that \(file) doesn't have, so the element draws without the shader. Its functions are \(names.sorted().joined(separator: ", ")). Mark the function [[ stitchable ]] and add its .metal file to the app target."
    }

    private static func shader(_ spec: ShaderSpec, time: Double, in bundle: Bundle) -> Shader? {
        guard let url = url(of: spec.library, in: bundle) else { return nil }
        let library = spec.library == nil ? ShaderLibrary.bundle(bundle) : ShaderLibrary(url: url)
        return Shader(
            function: ShaderFunction(library: library, name: spec.function), arguments: spec.arguments.map { argument($0, time: time) })
    }

    private static func url(of library: String?, in bundle: Bundle) -> URL? {
        let key = "\(bundle.bundlePath)/\(library ?? "default").metallib"
        if let url = libraries[key] { return url }
        let url = bundle.url(forResource: library ?? "default", withExtension: "metallib")
        libraries[key] = url
        return url
    }

    private static func names(in url: URL) -> Set<String>? {
        if let names = functionNames[url] { return names }
        guard let device = MTLCreateSystemDefaultDevice(), let library = try? device.makeLibrary(URL: url) else { return nil }
        let names = Set(library.functionNames)
        functionNames[url] = names
        return names
    }

    private static func argument(_ value: ShaderSpec.Value, time: Double) -> Shader.Argument {
        switch value {
        case let .float(x): .float(x)
        case let .float2(x, y): .float2(x, y)
        case let .float3(x, y, z): .float3(x, y, z)
        case let .float4(x, y, z, w): .float4(x, y, z, w)
        case let .color(name): .color(Palette.color(name) ?? .clear)
        case let .floats(values): .floatArray(values.map { Float($0) })
        case .time: .float(time)
        case .bounds: .boundingRect
        }
    }
}

struct ShaderEffect: ViewModifier {
    let spec: ShaderSpec
    @State private var start = Date.now

    func body(content: Content) -> some View {
        if spec.usesTime {
            TimelineView(.animation) { context in
                Shaders.apply(content, spec, time: context.date.timeIntervalSince(start), in: .main)
            }
        } else {
            Shaders.apply(content, spec, time: 0, in: .main)
        }
    }
}
