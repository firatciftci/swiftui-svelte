import Charts
import SvelteSwiftUI
import SwiftUI

public enum SvelteCharts {
    public static var components: Array<NativeComponent> {
        [NativeComponent("chart", of: ChartAttributes.self) { ChartElement(element: $0, attributes: $1) }]
            + MarkKind.allCases.map { kind in
                NativeComponent(kind.rawValue, attributes: kind.attributes) { MisplacedMark(element: $0) }
            }
    }
}

nonisolated enum Legend: String, Decodable {
    case automatic, visible, hidden, top, bottom, leading, trailing
}

nonisolated struct ChartAttributes: Decodable {
    var legend: Legend?
    var xaxis: Bool?
    var yaxis: Bool?
    var xlabel: String?
    var ylabel: String?
    var xdomain: Array<Double>?
    var ydomain: Array<Double>?
    var colors: [String: JSONValue]?
}

enum ChartScale {
    static let palette: Array<Color> = [.blue, .green, .orange, .purple, .red, .cyan, .yellow, .brown, .pink, .indigo]

    static func styles(for series: Array<String>, _ colors: [String: JSONValue]) -> Array<AnyShapeStyle> {
        series.enumerated().map { index, name in
            colors[name].flatMap(NativeElement.style) ?? AnyShapeStyle(palette[index % palette.count])
        }
    }

    static func domain(_ bounds: Array<Double>?) -> ClosedRange<Double>? {
        guard let bounds, bounds.count == 2, bounds[0] < bounds[1] else { return nil }
        return bounds[0]...bounds[1]
    }
}

struct ChartElement: View {
    let element: NativeElement
    let attributes: ChartAttributes

    var body: some View {
        let reading = Marks(element.elements)
        let labels = AxisLabels(x: attributes.xlabel ?? "X", y: attributes.ylabel ?? "Y")
        let numbers = (x: reading.marks.contains { $0.x?.kind == .number }, y: reading.marks.contains { $0.y?.kind == .number })
        Chart(reading.marks) { MarkContent(mark: $0, labels: labels) }
            .modifier(LegendPlacement(legend: attributes.legend ?? .automatic))
            .chartXAxis(attributes.xaxis == false ? .hidden : .automatic)
            .chartYAxis(attributes.yaxis == false ? .hidden : .automatic)
            .modifier(AxisTitles(x: attributes.xlabel, y: attributes.ylabel))
            .modifier(
                Domains(
                    x: numbers.x ? ChartScale.domain(attributes.xdomain) : nil, y: numbers.y ? ChartScale.domain(attributes.ydomain) : nil)
            )
            .modifier(SeriesColors(series: reading.series, colors: attributes.colors))
            .onChange(of: problems(reading), initial: true) { for problem in reading.problems { problem.report() } }
    }

    private func problems(_ reading: Marks) -> Array<String> {
        var messages = reading.problems.map(\.message)
        for (name, bounds) in [("xdomain", attributes.xdomain), ("ydomain", attributes.ydomain)]
        where bounds != nil && ChartScale.domain(bounds) == nil {
            messages.append("<chart>'s \(name) should be [lowest, highest], so the axis keeps its automatic range.")
        }
        return messages
    }
}

private struct LegendPlacement: ViewModifier {
    let legend: Legend

    func body(content: Content) -> some View {
        switch legend {
        case .automatic: content
        case .visible: content.chartLegend(.visible)
        case .hidden: content.chartLegend(.hidden)
        case .top: content.chartLegend(position: .top)
        case .bottom: content.chartLegend(position: .bottom)
        case .leading: content.chartLegend(position: .leading)
        case .trailing: content.chartLegend(position: .trailing)
        }
    }
}

private struct AxisTitles: ViewModifier {
    let x: String?
    let y: String?

    func body(content: Content) -> some View {
        switch (x, y) {
        case let (.some(x), .some(y)): content.chartXAxisLabel(x).chartYAxisLabel(y)
        case let (.some(x), nil): content.chartXAxisLabel(x)
        case let (nil, .some(y)): content.chartYAxisLabel(y)
        case (nil, nil): content
        }
    }
}

private struct Domains: ViewModifier {
    let x: ClosedRange<Double>?
    let y: ClosedRange<Double>?

    func body(content: Content) -> some View {
        switch (x, y) {
        case let (.some(x), .some(y)): content.chartXScale(domain: x).chartYScale(domain: y)
        case let (.some(x), nil): content.chartXScale(domain: x)
        case let (nil, .some(y)): content.chartYScale(domain: y)
        case (nil, nil): content
        }
    }
}

private struct SeriesColors: ViewModifier {
    let series: Array<String>
    let colors: [String: JSONValue]?

    func body(content: Content) -> some View {
        if let colors, !series.isEmpty {
            content.chartForegroundStyleScale(domain: series, range: ChartScale.styles(for: series, colors))
        } else {
            content
        }
    }
}

private struct MisplacedMark: View {
    let element: NativeElement

    var body: some View {
        Color.clear.frame(width: 0, height: 0).onAppear {
            element.warn("<\(element.name)> only draws inside a <chart>, so it shows nothing here.")
        }
    }
}
