import SwiftUI
import Testing

@testable import SvelteNative

@MainActor
struct ShaderTests {
    private func spec(_ fields: [String: JSONValue]) -> ShaderSpec? {
        ShaderSpec(.object(fields))
    }

    private func pixels(_ spec: ShaderSpec, at points: Array<Int>) throws -> Array<Array<Int>> {
        let halves = HStack(spacing: 0) {
            Color(red: 1, green: 0, blue: 0)
            Color(red: 0, green: 0, blue: 1)
        }.frame(width: 40, height: 20)
        let renderer = ImageRenderer(content: Shaders.apply(halves, spec, time: 0, in: .module).background(.black))
        renderer.scale = 1
        let pixels = try Pixels(renderer)
        return points.map { x in
            pixels.pixel(x, pixels.height / 2)
        }
    }

    @Test func readsAShaderAndItsArguments() throws {
        let plain = try #require(spec(["function": .string("paint")]))
        #expect(plain == ShaderSpec(function: "paint", type: .color, arguments: [], maxSampleOffset: .zero, library: nil))
        let full = try #require(
            spec([
                "function": .string("wave"), "type": .string("distortion"), "library": .string("Effects"),
                "maxSampleOffset": .number(8),
                "arguments": [
                    .number(1.5), [.number(1), .number(2)], [.number(1), .number(2), .number(3)],
                    [.number(1), .number(2), .number(3), .number(4)], ["color": .string("red")], ["floats": [.number(1), .number(2)]],
                    .string("time"), .string("bounds"),
                ],
            ]))
        #expect(
            full.arguments == [
                .float(1.5), .float2(1, 2), .float3(1, 2, 3), .float4(1, 2, 3, 4), .color("red"), .floats([1, 2]), .time, .bounds,
            ])
        #expect(full.type == .distortion && full.library == "Effects" && full.maxSampleOffset == CGSize(width: 8, height: 8))
        #expect(full.usesTime && !plain.usesTime)
        let offset = spec([
            "function": .string("f"), "type": .string("layer"), "maxSampleOffset": ["width": .number(4), "height": .number(2)],
        ])
        #expect(offset?.maxSampleOffset == CGSize(width: 4, height: 2))
    }

    @Test func rejectsShadersThatCantRun() {
        #expect(ShaderSpec(nil) == nil)
        #expect(spec([:]) == nil)
        #expect(spec(["function": .string("f"), "type": .string("blend")]) == nil)
        for argument: JSONValue in [
            .string("nope"), [.number(1)], [.number(1), .number(2), .number(3), .number(4), .number(5)], ["color": .string("nope")],
            ["floats": [.string("a")]], .bool(true),
        ] {
            #expect(spec(["function": .string("f"), "arguments": [argument]]) == nil, "\(argument)")
        }
    }

    @Test func runsColorDistortionAndLayerShadersFromTheLibrary() throws {
        let painted = try pixels(
            #require(spec(["function": .string("paint"), "arguments": [["color": .string("#00ff00")]]])), at: [5, 35])
        for pixel in painted { #expect(pixel[1] > 200 && pixel[0] < 60 && pixel[2] < 60, "\(pixel)") }
        let shifted = try pixels(
            #require(
                spec([
                    "function": .string("shift"), "type": .string("distortion"), "arguments": [.number(25)], "maxSampleOffset": .number(25),
                ])),
            at: [5])
        #expect(shifted[0][2] > 200 && shifted[0][0] < 60, "\(shifted)")
        let borrowed = try pixels(
            #require(
                spec(["function": .string("borrow"), "type": .string("layer"), "arguments": [.number(25)], "maxSampleOffset": .number(25)])),
            at: [5])
        #expect(borrowed[0][2] > 200 && borrowed[0][0] < 60, "\(borrowed)")
    }

    @Test func explainsAMissingFunctionOrLibrary() throws {
        #expect(try Shaders.problem(#require(spec(["function": .string("paint")])), in: .module) == nil)
        let missing = try Shaders.problem(#require(spec(["function": .string("ripple")])), in: .module)
        #expect(missing?.contains("default.metallib") == true && missing?.contains("paint") == true, "\(missing ?? "")")
        let library = try Shaders.problem(#require(spec(["function": .string("paint"), "library": .string("Effects")])), in: .module)
        #expect(library?.contains("Effects.metallib") == true, "\(library ?? "")")
        #expect(Shaders.libraries.keys.contains("\(Bundle.module.bundlePath)/default.metallib"))
        #expect(!Shaders.libraries.keys.contains("\(Bundle.module.bundlePath)/Effects.metallib"))
    }
}
