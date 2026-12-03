import Foundation
import Synchronization
import Testing

@testable import SvelteNative

struct DiagnosticsTests {
    @Test func reportsEachDiagnosticOnceWhereverItComesFrom() {
        let reported = Mutex<Array<Diagnostic>>([])
        let diagnostics = Diagnostics { diagnostic, _ in reported.withLock { $0.append(diagnostic) } }
        let unknown = Diagnostic(element: "span", attribute: "paddng", message: "No paddng.")
        #expect(diagnostics.report(unknown))
        var elsewhere = unknown
        elsewhere.location = "src/App.svelte:4:3"
        #expect(!diagnostics.report(elsewhere))
        #expect(diagnostics.report("No paddng.", element: "vstack", attribute: "paddng"))
        #expect(reported.withLock { $0 } == [unknown, Diagnostic(element: "vstack", attribute: "paddng", message: "No paddng.")])
    }

    @Test func dedupesByElementAttributeAndValueOrByMessageWithoutAnElement() {
        let diagnostics = Diagnostics()
        #expect(diagnostics.report("Unknown <buton>, did you mean <button>?", element: "buton"))
        #expect(!diagnostics.report("Unknown <buton>, shown as a red label.", element: "buton"))
        #expect(diagnostics.report("Bad pressed.", element: "buton", attribute: "pressed"))
        #expect(diagnostics.report("The module a replaces another."))
        #expect(diagnostics.report("The module b replaces another."))
        #expect(!diagnostics.report("The module b replaces another."))
    }

    @Test func readsTheSourceLocationThatDevelopmentBuildsStamp() {
        let node = Node(id: 1, kind: .element, name: "span", text: "")
        #expect(node.location == nil)
        node.setOwnAttributes(["data-loc": .string("src/App.svelte:4:3")])
        #expect(node.location == "src/App.svelte:4:3")
    }

    @Test func readsDiagnosticsFromJavaScriptAndReportsUnreadableOnes() {
        let reported = Mutex<Array<Diagnostic>>([])
        let diagnostics = Diagnostics { diagnostic, _ in reported.withLock { $0.append(diagnostic) } }
        diagnostics.report(json: #"{"element":"span","attribute":"class","value":"p-x","message":"Unknown class."}"#)
        diagnostics.report(json: "not json")
        #expect(
            reported.withLock { $0 } == [
                Diagnostic(element: "span", attribute: "class", value: "p-x", message: "Unknown class."),
                Diagnostic(message: "A development warning from JavaScript couldn't be read: not json"),
            ])
    }

    @Test func reportsAgainAfterAResetUnderANewGeneration() {
        let generations = Mutex<Array<Int>>([])
        let diagnostics = Diagnostics { _, generation in generations.withLock { $0.append(generation) } }
        diagnostics.report("Once.")
        diagnostics.reset()
        #expect(diagnostics.report("Once."))
        #expect(generations.withLock { $0 } == [0, 1])
        #expect(diagnostics.generation == 1)
    }

    @MainActor @Test func reportsColorsSymbolsAndFontsThatTheHostCannotFind() async throws {
        let runtime = try runtime(
            mountScript + """
                attr(2, "color", "blue");
                attr(2, "background", "ultraThinMaterial");
                attr(2, "tint", "rgb(51 102 255)");
                attr(2, "color", "chartreuse-ish");
                attr(2, "symbol", "star.fill");
                attr(2, "symbol", "no.such.symbol");
                attr(2, "fontname", "Helvetica");
                attr(2, "fontname", "NoSuchFont-Regular");
                attr(2, "fontfallbacks", ["Helvetica", "NoSuchFallback"]);
                attr(2, "color", "");
                """)
        let expected = [
            Diagnostic(
                element: "span", attribute: "color", value: "chartreuse-ish",
                message:
                    "<span> color=\"chartreuse-ish\" isn't a color or style, so it has no effect. Use a color name such as \"blue\", a system color such as \"systemGray4\", or a CSS color such as \"#3366ff\" or \"rgb(51 102 255)\"."
            ),
            Diagnostic(
                element: "span", attribute: "symbol", value: "no.such.symbol",
                message:
                    "<span> symbol=\"no.such.symbol\" isn't an SF Symbol on this OS version, so nothing shows. Check the name in the SF Symbols app, which also lists the OS version each symbol needs."
            ),
            Diagnostic(
                element: "span", attribute: "fontname", value: "NoSuchFont-Regular",
                message:
                    "<span> fontname=\"NoSuchFont-Regular\" isn't a font this app has, so it uses the system font instead. Add the font file to the app target, list it under UIAppFonts in Info.plist, and use the font's PostScript name, which Font Book shows."
            ),
            Diagnostic(
                element: "span", attribute: "fontfallbacks", value: "NoSuchFallback",
                message:
                    "<span> fontfallbacks=\"NoSuchFallback\" isn't a font this app has, so it uses the system font instead. Add the font file to the app target, list it under UIAppFonts in Info.plist, and use the font's PostScript name, which Font Book shows."
            ),
        ]
        try await eventually { runtime.diagnostics == expected }
        #expect(AttributeChecks.knownStyles.isSuperset(of: ["blue", "ultraThinMaterial", "rgb(51 102 255)"]))
        #expect(!AttributeChecks.knownStyles.contains("chartreuse-ish"))
    }

    @MainActor @Test func reportsShadersThatCannotRun() async throws {
        let runtime = try runtime(
            mountScript + """
                attr(2, "shader", { function: "duotone" });
                attr(2, "shader", { function: "ripple", type: "blend" });
                """)
        let expected = [
            Diagnostic(
                element: "span", attribute: "shader", value: "duotone",
                message:
                    "<span> shader=\"duotone\" needs a Metal function, but the app has no default.metallib, so the element draws without the shader. Add a .metal file with a [[ stitchable ]] function named duotone to the app target."
            ),
            Diagnostic(
                element: "span", attribute: "shader", value: "ripple",
                message:
                    "<span> shader=\"ripple\" isn't a shader, so it has no effect. Give it a function name, a type of color, distortion, or layer, and arguments that are numbers, arrays of 2 to 4 numbers, { color }, { floats }, \"time\", or \"bounds\"."
            ),
        ]
        try await eventually { runtime.diagnostics == expected }
    }

    @MainActor @Test func reportsStructuredAttributesThatCannotApply() async throws {
        let runtime = try runtime(
            mountScript + """
                attr(2, "phases", [{}, { scale: 1.2 }]);
                attr(2, "keyframes", { x: [{ value: 4, duration: 100 }] });
                attr(2, "phases", [{ scal: 1.2 }, {}]);
                attr(2, "keyframes", { x: [{ value: 4 }] });
                attr(2, "textreveal", { progress: 0.5, unit: "word" });
                attr(2, "textreveal", { progress: 0.5, unit: "letter" });
                attr(2, "alignmentguide", { id: "--value", at: "leading" });
                attr(2, "alignmentguide", { id: "top", at: "leading" });
                attr(2, "gesture", { priority: "high", sequence: ["longpress", "drag"] });
                attr(2, "gesture", { priority: "urgent" });
                attr(2, "keys", ["left", "pageup"]);
                attr(2, "keys", ["sideways"]);
                attr(2, "shortcut", "cmd+shift+s");
                attr(2, "shortcut", "cmd+save");
                """)
        let expected = [
            Diagnostic(
                element: "span", attribute: "phases", value: #"[{"scal":1.2},{}]"#,
                message:
                    #"<span> phases="[{"scal":1.2},{}]" isn't a phase sequence, so the element doesn't animate. Give it an array of at least two steps, or { steps, trigger }. Each step can set opacity, scale, blur, rotation, x, y, and brightness, plus an animation curve."#
            ),
            Diagnostic(
                element: "span", attribute: "keyframes", value: #"{"x":[{"value":4}]}"#,
                message:
                    #"<span> keyframes="{"x":[{"value":4}]}" isn't a keyframe animation, so the element doesn't animate. Give it a track for opacity, scale, blur, rotation, x, y, or brightness. Each track is an array of { value, duration } keyframes, with an optional curve of linear, cubic, spring, or move."#
            ),
            Diagnostic(
                element: "span", attribute: "textreveal", value: #"{"progress":0.5,"unit":"letter"}"#,
                message:
                    #"<span> textreveal="{"progress":0.5,"unit":"letter"}" isn't a text reveal, so all of the text shows. Give it a progress from 0 to 1, or { progress, unit } with a unit of character, word, or line."#
            ),
            Diagnostic(
                element: "span", attribute: "alignmentguide", value: #"{"at":"leading","id":"top"}"#,
                message:
                    #"<span> alignmentguide="{"at":"leading","id":"top"}" isn't an alignment guide, so it has no effect. Give it { id, at } or an array of them. id is a custom name such as --value or a built-in alignment such as leading, and at is an edge, center, or a number of points that fits that alignment's direction. An app can use up to 16 custom names."#
            ),
            Diagnostic(
                element: "span", attribute: "gesture", value: #"{"priority":"urgent"}"#,
                message:
                    #"<span> gesture="{"priority":"urgent"}" isn't a gesture rule, so the element's gestures keep their defaults. Give it { priority, sequence }, where priority is normal, high, or simultaneous, and sequence is ["longpress", "drag"]."#
            ),
            Diagnostic(
                element: "span", attribute: "keys", value: #"["sideways"]"#,
                message:
                    #"<span> keys="["sideways"]" isn't a list of keys, so onkeypress receives every key and handles none of them. Give it an array of key names, such as ["left", "right"], where each is one character or a name such as return, escape, left, or pageup."#
            ),
            Diagnostic(
                element: "span", attribute: "shortcut", value: "cmd+save",
                message:
                    #"<span> shortcut="cmd+save" isn't a keyboard shortcut, so the button has none. Give it modifiers and a key joined with +, such as cmd+s or cmd+shift+n, where the modifiers are cmd, shift, option, and ctrl, and the key is one character or a name such as return, escape, left, or pageup. Or use default or cancel."#
            ),
        ]
        try await eventually { runtime.diagnostics == expected }
    }

    @MainActor @Test func checksTheColorOfAColorPickerButNotOtherValues() async throws {
        let picker = try runtime(
            mountScript.replacingOccurrences(of: #""span""#, with: #""input""#) + """
                attr(2, "type", "color");
                attr(2, "value", "#FF9500");
                attr(2, "value", "notacolor");
                """)
        let expected = [
            Diagnostic(
                element: "input", attribute: "value", value: "notacolor",
                message:
                    "<input> value=\"notacolor\" isn't a color or style, so it has no effect. Use a color name such as \"blue\", a system color such as \"systemGray4\", or a CSS color such as \"#3366ff\" or \"rgb(51 102 255)\"."
            )
        ]
        try await eventually { picker.diagnostics == expected }
        let field = try runtime(
            mountScript.replacingOccurrences(of: #""span""#, with: #""input""#) + #"attr(2, "value", "notacolor");"#)
        field.settle()
        #expect(field.diagnostics.isEmpty)
    }

    @MainActor @Test func collectsTheRuntimesDiagnosticsForTheCurrentBundle() async throws {
        let duplicate = NativeModule("clipboard") {}
        let runtime = try runtime(
            mountScript + #"__nativeDiagnostic(JSON.stringify({ element: "span", message: "From the bundle." }));"#,
            modules: [duplicate])
        let expected = [
            Diagnostic(message: "The native module clipboard replaces another module with that name."),
            Diagnostic(element: "span", message: "From the bundle."),
        ]
        try await eventually { runtime.diagnostics == expected }
        runtime.reload()
        try await eventually { runtime.diagnostics == expected && runtime.loads == 2 }
        runtime.dismissDiagnostics()
        #expect(runtime.diagnostics.isEmpty)
    }
}
