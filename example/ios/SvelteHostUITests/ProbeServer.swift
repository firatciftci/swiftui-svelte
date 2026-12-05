import Network
import XCTest

final class ProbeServer: CatalogUITestCase {
    private struct Request: Decodable {
        let tests: Array<String>?
        let page: String?
        let largest: Bool?
    }

    private struct Outcome: Encodable {
        let name: String
        let passed: Bool
        let seconds: Double
        let issues: Array<String>
    }

    private final class Observer: NSObject, XCTestObservation {
        var outcomes: Array<Outcome> = []
        private var issues: Array<String> = []

        func testCaseWillStart(_: XCTestCase) {
            issues = []
        }

        func testCase(_: XCTestCase, didRecord issue: XCTIssue) {
            let location = issue.sourceCodeContext.location.map { "\($0.fileURL.lastPathComponent):\($0.lineNumber): " } ?? ""
            issues.append(location + issue.compactDescription)
        }

        func testCaseDidFinish(_ testCase: XCTestCase) {
            guard let run = testCase.testRun else { return }
            outcomes.append(Outcome(name: testCase.name, passed: run.hasSucceeded, seconds: run.totalDuration, issues: issues))
        }
    }

    private static let port = ProcessInfo.processInfo.environment["SVELTE_PROBE_PORT"].flatMap(NWEndpoint.Port.init)
    nonisolated(unsafe) private static var page: (name: String, largest: Bool)?

    override static var defaultTestSuite: XCTestSuite {
        port == nil ? XCTestSuite(name: "ProbeServer") : super.defaultTestSuite
    }

    func testServe() throws {
        let port = try XCTUnwrap(Self.port)
        let inbox = Inbox(port: port)
        var idle = Date()
        while Date().timeIntervalSince(idle) < 3600 {
            guard let (line, reply) = inbox.next() else {
                RunLoop.current.run(until: Date().addingTimeInterval(0.05))
                continue
            }
            let outcomes = (try? JSONDecoder().decode(Request.self, from: line)).map(run) ?? []
            reply((try? JSONEncoder().encode(outcomes)) ?? Data("[]".utf8))
            idle = Date()
        }
    }

    func testProbePage() throws {
        let page = try XCTUnwrap(Self.page)
        launch(
            ["-resetStorage", "-catalog", page.name]
                + (page.largest ? ["-UIPreferredContentSizeCategoryName", AccessibilityAuditUITests.largestSize] : []))
        waitFor(app.windows.firstMatch)
        XCTAssertFalse(
            app.staticTexts.containing(NSPredicate(format: "label BEGINSWITH 'Unknown element'")).firstMatch.exists,
            "\(page.name) has an unknown element")
        let findings = audit(page.name)
        XCTAssertTrue(findings.isEmpty, findings.joined(separator: "\n"))
    }

    private func run(_ request: Request) -> Array<Outcome> {
        let observer = Observer()
        XCTestObservationCenter.shared.addTestObserver(observer)
        defer { XCTestObservationCenter.shared.removeTestObserver(observer) }
        if let page = request.page {
            Self.page = (page, request.largest == true)
            ProbeServer(selector: #selector(testProbePage)).run()
        }
        for name in request.tests ?? [] {
            let parts = name.split(separator: "/").map(String.init)
            guard let type = NSClassFromString("SvelteHostUITests.\(parts[0])") as? XCTestCase.Type else {
                observer.outcomes.append(
                    Outcome(name: name, passed: false, seconds: 0, issues: ["There's no test class named \(parts[0])."]))
                continue
            }
            let tests = type.defaultTestSuite.tests.filter { parts.count < 2 || $0.name.hasSuffix(" \(parts[1])]") }
            if tests.isEmpty {
                observer.outcomes.append(Outcome(name: name, passed: false, seconds: 0, issues: ["There's no test named \(name)."]))
            }
            for test in tests { test.run() }
        }
        return observer.outcomes
    }
}

private final class Inbox: @unchecked Sendable {
    private let queue = DispatchQueue(label: "ProbeServer")
    private let listener: NWListener?
    private var pending: Array<(Data, (Data) -> Void)> = []

    init(port: NWEndpoint.Port) {
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: port)
        parameters.allowLocalEndpointReuse = true
        listener = try? NWListener(using: parameters)
        listener?.newConnectionHandler = { [weak self] connection in self?.accept(connection) }
        listener?.start(queue: queue)
    }

    func next() -> (Data, (Data) -> Void)? {
        queue.sync { pending.isEmpty ? nil : pending.removeFirst() }
    }

    private func accept(_ connection: NWConnection, buffer: Data = Data()) {
        if connection.state == .setup { connection.start(queue: queue) }
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            var buffer = buffer + (data ?? Data())
            if let end = buffer.firstIndex(of: 10) {
                let line = buffer[..<end]
                buffer.removeSubrange(...end)
                pending.append(
                    (
                        Data(line),
                        { reply in
                            connection.send(content: reply + Data([10]), completion: .contentProcessed { _ in connection.cancel() })
                        }
                    ))
            } else if isComplete || error != nil {
                connection.cancel()
            } else {
                accept(connection, buffer: buffer)
            }
        }
    }
}
