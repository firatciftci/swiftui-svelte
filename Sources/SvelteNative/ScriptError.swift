import Foundation

public nonisolated struct ScriptError: Error, Equatable, Sendable, CustomStringConvertible {
    nonisolated public enum Kind: Sendable {
        case script
        case bridge
        case load
    }

    nonisolated public struct Frame: Equatable, Sendable {
        public let function: String
        public let location: String
    }

    public let kind: Kind
    public let message: String
    public let frames: Array<Frame>

    init(kind: Kind = .script, message: String, frames: Array<Frame>) {
        self.kind = kind
        self.message = message
        self.frames = frames
    }

    public var description: String {
        ([message] + frames.map { "  at \($0.function.isEmpty ? "<anonymous>" : $0.function) (\($0.location))" })
            .joined(separator: "\n")
    }
}

nonisolated extension ScriptError {
    typealias SourceMaps = (String) -> SourceMap?

    private static let addressPrefix = "address at "

    static func maps(
        bundle source: URL, map: SourceMap?, bytecodeMap: SourceMap? = nil,
        modules: @escaping (_ file: String, _ isAddress: Bool) -> SourceMap? = { _, _ in nil }
    ) -> SourceMaps {
        { file in
            let isAddress = file.hasPrefix(addressPrefix)
            let path = isAddress ? String(file.dropFirst(addressPrefix.count)) : file
            guard path == source.absoluteString || path == source.path(percentEncoded: false) else {
                return modules(path, isAddress)
            }
            return isAddress ? bytecodeMap : map
        }
    }

    init(exception: any ScriptValue, kind: Kind = .script, maps: SourceMaps) {
        let stack = exception.property("stack")
        let lines = stack.isString ? (stack.toString() ?? "").split(separator: "\n").map(String.init) : []
        let isHermesStyle = lines.contains { Self.trimmed($0).hasPrefix("at ") }
        let frameLines = isHermesStyle ? lines.filter { Self.trimmed($0).hasPrefix("at ") } : lines
        self.init(
            kind: kind,
            message: exception.toString() ?? "Unknown error",
            frames: frameLines.compactMap { Self.frame(Self.safariStyle($0), maps: maps) })
    }

    private static func trimmed(_ line: String) -> String {
        String(line.drop { $0 == " " })
    }

    private static func safariStyle(_ line: String) -> String {
        let trimmed = Self.trimmed(line)
        guard trimmed.hasPrefix("at ") else { return line }
        let body = trimmed.dropFirst(3)
        guard body.hasSuffix(")"), let open = body.lastIndex(of: "(") else { return "@\(body)" }
        let name = body[..<open].dropLast()
        return "\(name)@\(body[body.index(after: open)...].dropLast())"
    }

    static func frame(_ line: String, maps: SourceMaps) -> Frame? {
        guard let at = location(in: line) else {
            return line == "[native code]" ? nil : Frame(function: line, location: "native")
        }
        guard let position = position(in: line, at: at) else {
            return Frame(function: String(line[..<at]), location: String(line[line.index(after: at)...]))
        }
        if let mapped = mapped(position, maps: maps) {
            return Frame(function: position.function, location: mapped)
        }
        let file = position.file.hasPrefix(addressPrefix) ? String(position.file.dropFirst(addressPrefix.count)) : position.file
        let name = file.split(separator: "/").last.map(String.init) ?? file
        return Frame(function: position.function, location: "\(name):\(position.line):\(position.column)")
    }

    static func symbolicate(_ text: String, maps: SourceMaps) -> String {
        guard text.contains("@") else { return text }
        return text.split(separator: "\n", omittingEmptySubsequences: false).map { part in
            let line = String(part)
            guard let at = location(in: line), let position = position(in: line, at: at),
                let mapped = mapped(position, maps: maps)
            else { return line }
            return "\(position.function)@\(mapped)"
        }.joined(separator: "\n")
    }

    private struct Position {
        let function: String
        let file: String
        let line: Int
        let column: Int
    }

    private static func position(in line: String, at: String.Index) -> Position? {
        let parts = line[line.index(after: at)...].split(separator: ":", omittingEmptySubsequences: false)
        guard parts.count >= 3, let lineNumber = Int(parts[parts.count - 2]), let column = Int(parts[parts.count - 1])
        else { return nil }
        return Position(
            function: String(line[..<at]), file: parts.dropLast(2).joined(separator: ":"), line: lineNumber, column: column)
    }

    private static func mapped(_ position: Position, maps: SourceMaps) -> String? {
        guard let mapped = maps(position.file)?.location(line: position.line, column: position.column) else { return nil }
        return "\(clean(mapped.file)):\(mapped.line):\(mapped.column)"
    }

    private static func location(in line: String) -> String.Index? {
        var candidate = line.firstIndex(of: "@")
        while let at = candidate {
            let rest = line[line.index(after: at)...]
            if rest.hasPrefix("/") || rest.hasPrefix("[native code]") { return at }
            if let colon = rest.firstIndex(of: ":"), rest[..<colon].first?.isLetter == true,
                rest[..<colon].allSatisfy({ $0.isLetter || $0.isNumber || "+-.".contains($0) })
            {
                return at
            }
            candidate = rest.firstIndex(of: "@")
        }
        return line.lastIndex(of: "@")
    }

    private static func clean(_ path: String) -> String {
        if let range = path.range(of: "node_modules/", options: .backwards) { return String(path[range.upperBound...]) }
        var path = Substring(path)
        while path.hasPrefix("../") || path.hasPrefix("./") {
            path = path.dropFirst(path.hasPrefix("../") ? 3 : 2)
        }
        return String(path)
    }
}
