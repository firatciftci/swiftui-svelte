import Foundation
import Testing

@testable import SvelteNative
@testable import SvelteNativeCharts

@MainActor
struct ChartsTests {
    private func runtime() throws -> SvelteRuntime {
        let url = FileManager.default.temporaryDirectory.appending(path: "\(UUID().uuidString).js")
        try "".write(to: url, atomically: true, encoding: .utf8)
        return SvelteRuntime(source: .bundle(url))
    }

    private func marks(_ children: Array<(String, [String: JSONValue])>) throws -> Marks {
        let chart = Node(id: 1, kind: .element, name: "chart", text: "")
        chart.children = children.enumerated().map { index, child in
            let node = Node(id: index + 2, kind: .element, name: child.0, text: "")
            node.setOwnAttributes(child.1)
            return node
        }
        return Marks(NativeElement(node: chart, runtime: try runtime()).elements)
    }

    @Test func readsNumbersCategoriesAndDates() throws {
        #expect(PlotValue(.number(4)) == .number(4))
        #expect(PlotValue(.string("Jan")) == .category("Jan"))
        #expect(PlotValue(.string("2026-11-29T12:30:00.000Z")) == .date(Date(timeIntervalSinceReferenceDate: 817_648_200)))
        #expect(PlotValue(.string("2026-11-29T12:30:00Z")) == .date(Date(timeIntervalSinceReferenceDate: 817_648_200)))
        let day = try #require(Calendar.current.date(from: DateComponents(year: 2026, month: 11, day: 29)))
        #expect(PlotValue(.string("2026-11-29")) == .date(day))
        #expect(PlotValue(.string("1-2 years")) == .category("1-2 years"))
        #expect(PlotValue(.bool(true)) == nil)
        #expect(PlotValue(nil) == nil)
    }

    @Test func turnsChildElementsIntoMarks() throws {
        let reading = try marks([
            ("barmark", ["x": "Jan", "y": 3, "series": "North", "stacking": "normalized"]),
            ("barmark", ["x": "Jan", "y": 4, "series": "South"]),
            ("barmark", ["x": "Feb", "y": 5, "series": "North"]),
            ("rulemark", ["y": 4, "label": "Target"]),
            ("rulemark", ["x": "Feb"]),
        ])
        #expect(reading.problems.isEmpty)
        #expect(reading.marks.map(\.id) == [2, 3, 4, 5, 6])
        #expect(reading.series == ["North", "South"])
        #expect(reading.marks[0].stacking == .normalized)
        #expect(reading.marks[3].y == .number(4) && reading.marks[3].x == nil)
        #expect(reading.marks[4].x == .category("Feb") && reading.marks[4].y == nil)
    }

    @Test func skipsMarksItCantPlotAndSaysWhy() throws {
        let reading = try marks([
            ("barmark", ["x": "Jan", "y": 3]),
            ("linemark", ["x": "Feb"]),
            ("pointmark", ["x": true, "y": 1]),
            ("rulemark", ["label": "Nothing"]),
            ("barmark", ["x": 2, "y": 3]),
            ("areamark", ["x": "Mar", "y": 1, "interpolation": "wiggly"]),
            ("span", ["text": "Hi"]),
        ])
        #expect(reading.marks.map(\.id) == [2])
        #expect(
            reading.problems.map(\.message).prefix(4) == [
                "<linemark> needs both x and y, so the chart skips it.",
                "<pointmark>'s x should be a number, a string, or a date, so the chart skips the mark.",
                "<rulemark> needs an x for a vertical line or a y for a horizontal one, so the chart skips it.",
                "<barmark>'s x is a number, but the chart's x axis already shows category values, and one axis can't mix them. The chart skips the mark.",
            ])
        #expect(reading.problems[4].error is DecodingError)
        #expect(reading.problems[5].message == "<chart> draws only marks, such as <barmark> and <linemark>, so it skips <span>.")
    }

    @Test func drawsSectorsAsAPieThatAxisMarksCantJoin() throws {
        let reading = try marks([
            ("sectormark", ["angle": 30, "series": "Rent", "innerradius": 0.6, "angularinset": 2, "label": "30%"]),
            ("sectormark", ["angle": 0, "series": "Fun"]),
            ("sectormark", ["series": "Food"]),
            ("sectormark", ["angle": -4, "series": "Debt"]),
            ("barmark", ["x": "Jan", "y": 3]),
        ])
        #expect(reading.marks.map(\.angle) == [30, 0])
        #expect(reading.series == ["Rent", "Fun"])
        #expect(reading.marks[0].sector.innerRadius == 0.6 && reading.marks[0].sector.angularInset == 2)
        #expect(reading.marks[1].sector.innerRadius == nil && reading.marks[1].x == nil && reading.marks[1].y == nil)
        #expect(
            reading.problems.map(\.message) == [
                "<sectormark> needs an angle of zero or more, so the chart skips it.",
                "<sectormark> needs an angle of zero or more, so the chart skips it.",
                "<barmark> needs x and y axes, but this <chart> draws a pie of <sectormark>s. The chart skips the mark.",
            ])
        let mixed = try marks([("barmark", ["x": "Jan", "y": 3]), ("sectormark", ["angle": 30])])
        #expect(
            mixed.problems.map(\.message) == [
                "<sectormark> draws a pie, so it can't share a <chart> with marks on x and y axes. The chart skips it."
            ])
    }

    @Test func findsTheSectorUnderAnAngleAndTheAngleOfASector() throws {
        let reading = try marks([
            ("sectormark", ["angle": 30, "series": "Rent"]),
            ("sectormark", ["angle": 10]),
            ("sectormark", ["angle": 60, "series": "Food"]),
        ])
        #expect(ChartScale.series(at: 12, in: reading.marks) == "Rent")
        #expect(ChartScale.series(at: 35, in: reading.marks) == nil)
        #expect(ChartScale.series(at: 40.5, in: reading.marks) == "Food")
        #expect(ChartScale.series(at: 120, in: reading.marks) == nil)
        #expect(ChartScale.angle(of: "Rent", in: reading.marks) == 15)
        #expect(ChartScale.angle(of: "Food", in: reading.marks) == 70)
        #expect(ChartScale.angle(of: "Fun", in: reading.marks) == nil)
        #expect(ChartScale.angle(of: nil, in: reading.marks) == nil)
    }

    @Test func sendsTheSelectedXAsTheValueJavaScriptGaveIt() {
        #expect(ChartScale.selection(.category("Feb")) == "Feb")
        #expect(ChartScale.selection(.number(2.5)) == 2.5)
        #expect(ChartScale.selection(.date(Date(timeIntervalSinceReferenceDate: 817_648_200))) == "2026-11-29T12:30:00.000Z")
        #expect(ChartScale.selection(nil) == .null)
    }

    @Test func colorsEachSeriesFromColorsOrThePalette() {
        let styles = ChartScale.styles(for: ["North", "South", "East"], ["North": "teal", "East": "nope"])
        #expect(styles.count == 3)
        #expect(ChartScale.domain([0, 100]) == 0...100)
        #expect(ChartScale.domain([5, 5]) == nil)
        #expect(ChartScale.domain([1]) == nil)
        #expect(ChartScale.domain(nil) == nil)
    }

    @Test func registersTheChartAndEveryMark() {
        #expect(SvelteCharts.components.map(\.name) == ["chart", "barmark", "linemark", "pointmark", "areamark", "rulemark", "sectormark"])
    }

    @Test func declaresTheSameAttributesInTypeScriptAsInSwift() throws {
        let url = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "../../packages/charts/index.d.ts")
        let types = try TypeDeclarations(try String(contentsOf: url, encoding: .utf8))
        #expect(try types.keys("ChartAttributes") == AttributeNames.of(ChartAttributes.self))
        let elements = types.elements()
        #expect(elements["chart"] == "NativeElement<ChartAttributes, ChartEvents>")
        let chart = try #require(SvelteCharts.components.first)
        #expect(try chart.owned == types.keys("ChartAttributes").union(types.keys("ChartEvents")))
        for kind in MarkKind.allCases {
            let declared = try #require(elements[kind.rawValue], "\(kind.rawValue)")
            #expect(try types.keys(declared) == Set(kind.attributes), "\(kind.rawValue)")
        }
        #expect(AttributeNames.of(MarkAttributes.self) == Set(MarkKind.allCases.flatMap(\.attributes)))
    }
}

private struct TypeDeclarations {
    private let source: String

    init(_ source: String) throws {
        self.source = source.replacing(try Regex(#"/\*\*[\s\S]*?\*/"#), with: "")
    }

    func keys(_ name: String) throws -> Set<String> {
        guard let match = source.firstMatch(of: try Regex("type \(name) =([^;]*?)\\{([\\s\\S]*?)\\};")) else { return [] }
        let references = (match.output[1].substring ?? "").matches(of: /(\w+)\s*&/).map { String($0.output.1) }
        let own = (match.output[2].substring ?? "").matches(of: /\n\s+(\w+)\??:/).map { String($0.output.1) }
        var keys = Set(own)
        for reference in references { keys.formUnion(try self.keys(reference)) }
        return keys
    }

    func elements() -> [String: String] {
        guard let block = source.firstMatch(of: /interface NativeElements \{([\s\S]*?)\n  \}/) else { return [:] }
        var elements: [String: String] = [:]
        for match in block.output.1.matches(of: /\n\s+(\w+): ([^;]+);/) { elements[String(match.output.1)] = String(match.output.2) }
        return elements
    }
}
