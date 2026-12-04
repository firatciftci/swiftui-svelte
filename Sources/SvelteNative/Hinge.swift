import CoreFoundation

nonisolated struct Hinge: Equatable, Sendable {
    private static let statuses = ["unknown", "closed", "partiallyOpen", "fullyOpen"]

    let status: String
    let degrees: Double

    init(status: Int, radians: CGFloat) {
        self.status = Self.statuses.indices.contains(status) ? Self.statuses[status] : "unknown"
        degrees = (Double(radians) * 180 / .pi * 100).rounded() / 100
    }

    var json: JSONValue {
        ["status": .string(status), "angle": .number(degrees)]
    }
}
