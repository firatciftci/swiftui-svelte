import CryptoKit
import Foundation
import Network

nonisolated final class TestServer: @unchecked Sendable {
    private let queue = DispatchQueue(label: "TestServer")
    private let listener: NWListener
    private var connections: Array<NWConnection> = []
    private var isStarted = false
    private var files: [String: String] = [:]
    private var sockets = 0
    private var log: Array<String> = []
    private var bodyBytes = 0
    private let stash = WPTStash()

    var openSockets: Int { queue.sync { sockets } }
    var transferredBodyBytes: Int { queue.sync { bodyBytes } }
    var requests: Array<String> { queue.sync { log } }

    init() throws {
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
        listener = try NWListener(using: parameters)
    }

    func start() async throws -> UInt16 {
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<UInt16, any Error>) in
            listener.stateUpdateHandler = { [self] state in
                guard !isStarted else { return }
                switch state {
                case .ready:
                    isStarted = true
                    continuation.resume(returning: listener.port?.rawValue ?? 0)
                case .failed(let error):
                    isStarted = true
                    continuation.resume(throwing: error)
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                guard let self else { return }
                connections.append(connection)
                ServerConnection(
                    connection: connection, queue: queue, files: { [weak self] in self?.files[$0] },
                    onSocket: { [weak self] change in self?.sockets += change },
                    onRequest: { [weak self] request in self?.log.append(request) },
                    onBody: { [weak self] count in self?.bodyBytes += count }, stash: stash
                ).start()
            }
            listener.start(queue: queue)
        }
    }

    func serve(_ text: String, at path: String) {
        queue.sync { files[path] = text }
    }

    func stop() {
        queue.sync {
            listener.cancel()
            for connection in connections { connection.forceCancel() }
            connections = []
        }
    }
}

nonisolated final class ServerConnection: @unchecked Sendable {
    let connection: NWConnection
    let queue: DispatchQueue
    let stash: WPTStash
    private let files: (String) -> String?
    private let onSocket: (Int) -> Void
    private let onRequest: (String) -> Void
    private let onBody: (Int) -> Void
    private var buffer = Data()
    private var isWebSocket = false
    private var message = Data()
    private var messageOpcode: UInt8 = 0
    private var isClosing = false
    private var socketPath = "/ws"
    private var upload: Upload?

    private struct Upload {
        let method: String
        let target: String
        let headers: [String: String]
        let keepsBody: Bool
        var body = Data()
        var hash = SHA256()
        var count = 0
    }

    init(
        connection: NWConnection, queue: DispatchQueue, files: @escaping (String) -> String?,
        onSocket: @escaping (Int) -> Void, onRequest: @escaping (String) -> Void, onBody: @escaping (Int) -> Void,
        stash: WPTStash
    ) {
        self.connection = connection
        self.stash = stash
        self.queue = queue
        self.files = files
        self.onSocket = onSocket
        self.onRequest = onRequest
        self.onBody = onBody
    }

    private static func httpDate(_ body: Data) -> String {
        var seconds: UInt32 = 0
        for byte in SHA256.hash(data: body).prefix(4) { seconds = seconds << 8 | UInt32(byte) }
        return Date(timeIntervalSince1970: Double(seconds)).formatted(
            .verbatim(
                "\(weekday: .abbreviated), \(day: .twoDigits) \(month: .abbreviated) \(year: .defaultDigits) \(hour: .twoDigits(clock: .twentyFourHour, hourCycle: .zeroBased)):\(minute: .twoDigits):\(second: .twoDigits) GMT",
                locale: Locale(identifier: "en_US_POSIX"), timeZone: .gmt, calendar: Calendar(identifier: .gregorian)))
    }

    func start() {
        connection.start(queue: queue)
        receive()
    }

    private func receive() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { [self] data, _, isComplete, error in
            if let data { buffer.append(data) }
            if isWebSocket { readFrames() } else if upload != nil { readChunks() } else { readRequest() }
            if isComplete || error != nil {
                if isWebSocket { onSocket(-1) }
                connection.cancel()
                return
            }
            receive()
        }
    }

    private func readRequest() {
        let separator = Data("\r\n\r\n".utf8)
        guard let end = buffer.range(of: separator) else { return }
        let head = String(buffer[buffer.startIndex..<end.lowerBound].map { Character(Unicode.Scalar($0)) })
        var lines = head.components(separatedBy: "\r\n")
        let requestLine = lines.removeFirst().split(separator: " ")
        guard requestLine.count >= 2 else { return }
        var headers: [String: String] = [:]
        for line in lines {
            guard let colon = line.firstIndex(of: ":") else { continue }
            let name = line[..<colon].lowercased()
            let value = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
            headers[name] = headers[name].map { "\($0), \(value)" } ?? value
        }
        let isConditional = headers["if-none-match"] != nil || headers["if-modified-since"] != nil
        let path = String(requestLine[1].split(separator: "?", maxSplits: 1)[0])
        if headers["transfer-encoding"]?.lowercased().contains("chunked") == true {
            buffer = Data(buffer[end.upperBound...])
            upload = Upload(
                method: String(requestLine[0]), target: String(requestLine[1]), headers: headers, keepsBody: path != "/upload")
            onRequest("\(requestLine[0]) \(path)")
            readChunks()
            return
        }
        let length = Int(headers["content-length"] ?? "0") ?? 0
        guard buffer.distance(from: end.upperBound, to: buffer.endIndex) >= length else { return }
        let bodyStart = end.upperBound
        let body = Data(buffer[bodyStart..<buffer.index(bodyStart, offsetBy: length)])
        buffer = Data(buffer[buffer.index(bodyStart, offsetBy: length)...])
        onRequest("\(requestLine[0]) \(path)\(isConditional ? " conditional" : "")")
        route(method: String(requestLine[0]), target: String(requestLine[1]), headers: headers, body: body)
    }

    private func readChunks() {
        while var current = upload {
            guard let lineEnd = buffer.range(of: Data("\r\n".utf8)) else { return }
            let line = String(bytes: buffer[buffer.startIndex..<lineEnd.lowerBound], encoding: .utf8) ?? ""
            let size = Int(line.split(separator: ";", maxSplits: 1).first ?? "", radix: 16) ?? 0
            guard buffer.distance(from: lineEnd.upperBound, to: buffer.endIndex) >= size + 2 else { return }
            let chunkEnd = buffer.index(lineEnd.upperBound, offsetBy: size)
            let chunk = buffer[lineEnd.upperBound..<chunkEnd]
            current.hash.update(data: chunk)
            current.count += size
            onBody(size)
            if current.keepsBody { current.body.append(chunk) }
            buffer = Data(buffer[buffer.index(chunkEnd, offsetBy: 2)...])
            upload = size == 0 ? nil : current
            if size == 0 {
                let digest = current.hash.finalize().map { String(format: "%02x", $0) }.joined()
                route(
                    method: current.method, target: current.target, headers: current.headers, body: current.body,
                    upload: (current.count, digest))
            }
        }
    }

    private func route(
        method: String, target: String, headers: [String: String], body: Data,
        upload: (bytes: Int, sha256: String)? = nil
    ) {
        let components = URLComponents(string: "http://localhost\(target)")
        let path = components?.path ?? "/"
        let query = Dictionary(
            (components?.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
        if headers["upgrade"]?.lowercased() == "websocket" {
            upgrade(headers: headers, path: path)
            return
        }
        switch path {
        case "/json":
            respond(200, ["content-type": "application/json"], Data(#"{"ok":true,"list":[1,2,3]}"#.utf8))
        case "/echo":
            let echo: [String: Any] = [
                "method": method, "path": target, "headers": headers, "body": (String(bytes: body, encoding: .utf8) ?? ""),
            ]
            respond(200, ["content-type": "application/json"], (try? JSONSerialization.data(withJSONObject: echo)) ?? Data())
        case "/mirror":
            respond(200, ["content-type": "application/octet-stream"], body)
        case "/bytes":
            let count = Int(query["n"] ?? "0") ?? 0
            respond(200, ["content-type": "application/octet-stream"], Data((0..<count).map { UInt8($0 % 256) }))
        case "/cookie":
            respond(200, ["set-cookie": "swiftui_test=kept; Path=/"], Data("ok".utf8))
        case "/set-cookie":
            let value = query["value"] ?? ""
            let cookie = "\(query["name"] ?? "")=\(value); Path=/\(value.isEmpty ? "; Max-Age=0" : "")"
            respond(200, ["set-cookie": cookie], Data("ok".utf8))
        case "/cookies":
            let head =
                "HTTP/1.1 200 OK\r\nset-cookie: first=1; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT\r\nset-cookie: second=2; Path=/; Max-Age=0\r\n"
                + "content-length: 2\r\nconnection: close\r\n\r\nok"
            connection.send(content: Data(head.utf8), completion: .contentProcessed { [connection] _ in connection.cancel() })
        case "/redirect":
            respond(Int(query["status"] ?? "") ?? 302, ["location": query["to"] ?? "/"], Data())
        case "/download":
            let total = Int(query["n"] ?? "0") ?? 0
            let headers = ["content-type": "application/octet-stream", "content-length": String(total), "connection": "close"]
            connection.send(content: head(200, headers), completion: .idempotent)
            download(remaining: total)
        case "/upload":
            let digest = upload ?? (body.count, SHA256.hash(data: body).map { String(format: "%02x", $0) }.joined())
            let json = #"{"bytes":\#(digest.bytes),"sha256":"\#(digest.sha256)","chunked":\#(upload != nil)}"#
            respond(200, ["content-type": "application/json"], Data(json.utf8))
        case "/headers":
            respond(200, ["x-one": "1", "x-two": "two"], Data("ok".utf8))
        case "/stream":
            var headers = ["content-type": query["type"] == "plain" ? "text/plain" : "text/event-stream"]
            if query["nosniff"] != nil { headers["x-content-type-options"] = "nosniff" }
            stream(["one\n", "two\n", "three\n"], delay: query["slow"] == nil ? 0.04 : 5, headers: headers)
        case "/sse":
            let chunks =
                headers["last-event-id"] == nil
                ? [
                    "retry: 10\n", ": comment\n", "id: 1\ndata: hello\n\n",
                    "event: named\r\nid: 2\r\ndata: a\rdata: b\r\n\r\n", "data: split\r", "\ndata: crlf\n\n",
                    "event: blank\ndata:\n\n", "id: 3\n\n", "data: partial",
                ] : ["data: resumed\n\n"]
            stream(chunks, delay: 0.005)
        case "/slow":
            queue.asyncAfter(deadline: .now() + 5) { [self] in respond(200, [:], Data("late".utf8)) }
        case let path where path.hasPrefix("/status/"):
            let status = Int(path.dropFirst(8)) ?? 500
            respond(status, [:], status == 204 || status == 304 ? Data() : Data("status \(status)".utf8))
        case let path where files(path) != nil:
            respondWithFile(path, method: method, headers: headers)
        default:
            if !respondAsLibrary(path), !respondAsWPT(method: method, target: target, headers: headers, body: body) {
                respond(404, [:], Data("not found".utf8))
            }
        }
    }

    private func respondWithFile(_ path: String, method: String, headers: [String: String]) {
        let body = Data((files(path) ?? "").utf8)
        let tag = "\"" + SHA256.hash(data: body).prefix(8).map { String(format: "%02x", $0) }.joined() + "\""
        let isPlain = path.hasPrefix("/plain/")
        let isDated = path.hasPrefix("/dated/")
        let modified = Self.httpDate(body)
        if method == "HEAD", isPlain {
            respond(405, [:], Data())
        } else if isDated, headers["if-modified-since"] == modified {
            respond(304, ["last-modified": modified], Data())
        } else if !isPlain, !isDated, headers["if-none-match"] == tag {
            respond(304, ["etag": tag], Data())
        } else {
            let validators = isPlain ? [:] : isDated ? ["last-modified": modified] : ["etag": tag]
            respond(200, validators.merging(["content-type": "text/javascript"]) { $1 }, body, sendsBody: method != "HEAD")
        }
    }

    private func respondAsLibrary(_ path: String) -> Bool {
        switch path {
        case "/graphql":
            respond(200, ["content-type": "application/json"], Data(#"{"data":{"books":[{"title":"Dune"},{"title":"Emma"}]}}"#.utf8))
        case "/chat":
            let events = [
                #"{"type":"start","messageId":"reply"}"#, #"{"type":"text-start","id":"text"}"#,
                #"{"type":"text-delta","id":"text","delta":"Hello"}"#, #"{"type":"text-delta","id":"text","delta":" there"}"#,
                #"{"type":"text-end","id":"text"}"#, #"{"type":"finish"}"#, "[DONE]",
            ]
            let headers = ["content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1"]
            stream(events.map { "data: \($0)\n\n" }, delay: 0.02, headers: headers)
        default:
            return false
        }
        return true
    }

    private func download(remaining: Int) {
        guard remaining > 0 else {
            connection.send(content: nil, isComplete: true, completion: .contentProcessed { [connection] _ in connection.cancel() })
            return
        }
        let size = min(65536, remaining)
        connection.send(
            content: Data(repeating: 7, count: size),
            completion: .contentProcessed { [self] _ in
                onBody(size)
                download(remaining: remaining - size)
            })
    }

    func head(_ status: Int, _ headers: [String: String], reason: String? = nil) -> Data {
        var text = "HTTP/1.1 \(status) \(reason ?? HTTPURLResponse.localizedString(forStatusCode: status).capitalized)\r\n"
        for (name, value) in headers.sorted(by: { $0.key < $1.key }) { text += "\(name): \(value)\r\n" }
        return Self.bytes(text + "\r\n")
    }

    static func bytes(_ text: String) -> Data {
        Data(text.unicodeScalars.map { UInt8(truncatingIfNeeded: $0.value) })
    }

    func respond(_ status: Int, _ headers: [String: String], _ body: Data, sendsBody: Bool = true, reason: String? = nil) {
        var headers = headers
        headers["connection"] = "close"
        if status != 204, status != 304 { headers["content-length"] = String(body.count) }
        var data = head(status, headers, reason: reason)
        if sendsBody { data.append(body) }
        connection.send(content: data, completion: .contentProcessed { [connection] _ in connection.cancel() })
    }

    func stream(
        _ chunks: Array<String>, delay: Double, headers: [String: String] = ["content-type": "text/event-stream"]
    ) {
        stream(chunks.map { Data($0.utf8) }, delay: delay, headers: headers)
    }

    func stream(_ chunks: Array<Data>, delay: Double, headers: [String: String]) {
        let headers = headers.merging(["transfer-encoding": "chunked", "connection": "close"]) { $1 }
        connection.send(content: head(200, headers), completion: .idempotent)
        send(chunks, from: 0, delay: delay)
    }

    private func send(_ chunks: Array<Data>, from index: Int, delay: Double) {
        guard index < chunks.count else {
            connection.send(content: Data("0\r\n\r\n".utf8), completion: .contentProcessed { [connection] _ in connection.cancel() })
            return
        }
        let chunk = chunks[index]
        var data = Data((String(chunk.count, radix: 16) + "\r\n").utf8)
        data.append(chunk)
        data.append(Data("\r\n".utf8))
        connection.send(content: data, completion: .idempotent)
        queue.asyncAfter(deadline: .now() + delay) { [self] in send(chunks, from: index + 1, delay: delay) }
    }

    private func upgrade(headers: [String: String], path: String) {
        let key = headers["sec-websocket-key"] ?? ""
        let accept = Data(Insecure.SHA1.hash(data: Data((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").utf8)))
            .base64EncodedString()
        var response = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
        response += "Sec-WebSocket-Accept: \(accept)\r\n"
        let requested = (headers["sec-websocket-protocol"] ?? "").split(separator: ",").map {
            $0.trimmingCharacters(in: .whitespaces)
        }
        let choosesFirst = path == "/ws" || path == "/protocol_array"
        let chosen = choosesFirst ? requested.first : requested.first(where: { $0 == "echo" })
        if let chosen { response += "Sec-WebSocket-Protocol: \(chosen)\r\n" }
        connection.send(content: Data((response + "\r\n").utf8), completion: .idempotent)
        isWebSocket = true
        socketPath = path
        onSocket(1)
        if path == "/referrer" { send(opcode: 0x1, payload: Data((headers["referer"] ?? "MISSING AS PER FETCH").utf8)) }
        if path == "/protocol_array" { send(opcode: 0x1, payload: Data((chosen ?? "").utf8)) }
        readFrames()
    }

    private func readFrames() {
        while true {
            let bytes = Array(buffer)
            guard bytes.count >= 2 else { return }
            let isFinal = bytes[0] & 0x80 != 0
            let opcode = bytes[0] & 0x0F
            let isMasked = bytes[1] & 0x80 != 0
            var length = Int(bytes[1] & 0x7F)
            var offset = 2
            if length == 126 {
                guard bytes.count >= 4 else { return }
                length = Int(bytes[2]) << 8 | Int(bytes[3])
                offset = 4
            } else if length == 127 {
                guard bytes.count >= 10 else { return }
                length = 0
                for byte in bytes[2..<10] { length = length << 8 | Int(byte) }
                offset = 10
            }
            let maskOffset = offset
            if isMasked { offset += 4 }
            guard bytes.count >= offset + length else { return }
            var payload = Array(bytes[offset..<offset + length])
            if isMasked {
                for index in payload.indices { payload[index] ^= bytes[maskOffset + index % 4] }
            }
            buffer = Data(bytes[(offset + length)...])
            handle(opcode: opcode, isFinal: isFinal, payload: Data(payload))
        }
    }

    private func handle(opcode: UInt8, isFinal: Bool, payload: Data) {
        switch opcode {
        case 0x0, 0x1, 0x2:
            if opcode != 0 { messageOpcode = opcode }
            message.append(payload)
            guard isFinal else { return }
            let data = message
            message = Data()
            let text = messageOpcode == 0x1 ? String(bytes: data, encoding: .utf8) ?? "" : ""
            if socketPath != "/ws" {
                answerWPT(opcode: messageOpcode, data: data, text: text)
            } else if text.hasPrefix("big "), let count = Int(text.dropFirst(4)) {
                send(opcode: 0x1, payload: Data(repeating: 0x61, count: count))
            } else if text == "close" {
                isClosing = true
                var close = Data([0x0F, 0xA0])
                close.append(Data("bye".utf8))
                send(opcode: 0x8, payload: close)
            } else {
                send(opcode: messageOpcode, payload: data)
            }
        case 0x8:
            if isClosing {
                connection.cancel()
            } else {
                isClosing = true
                send(opcode: 0x8, payload: payload) { [connection] in connection.cancel() }
            }
        case 0x9:
            send(opcode: 0xA, payload: payload)
        default:
            break
        }
    }

    private func answerWPT(opcode: UInt8, data: Data, text: String) {
        switch socketPath {
        case "/handshake_no_extensions", "/referrer":
            break
        case "/receive-many-with-backpressure":
            send(opcode: 0x1, payload: Data(String(data.count).utf8))
        default:
            send(opcode: opcode, payload: data)
            if opcode == 0x1, text == "Goodbye" {
                isClosing = true
                send(opcode: 0x8, payload: Data([0x03, 0xE8]))
            }
        }
    }

    func send(opcode: UInt8, payload: Data, then done: (@Sendable () -> Void)? = nil) {
        var frame = Data([0x80 | opcode])
        if payload.count < 126 {
            frame.append(UInt8(payload.count))
        } else if payload.count < 65_536 {
            frame.append(contentsOf: [126, UInt8(payload.count >> 8), UInt8(payload.count & 0xFF)])
        } else {
            frame.append(127)
            for shift in stride(from: 56, through: 0, by: -8) { frame.append(UInt8((payload.count >> shift) & 0xFF)) }
        }
        frame.append(payload)
        connection.send(content: frame, completion: .contentProcessed { _ in done?() })
    }
}
