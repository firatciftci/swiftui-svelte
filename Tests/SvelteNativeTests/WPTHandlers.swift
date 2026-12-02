import Foundation

nonisolated final class WPTStash: @unchecked Sendable {
    var values: [String: String] = [:]
}

nonisolated struct WPTQuery {
    let pairs: Array<(name: String, value: Data)>

    init(_ target: String) {
        guard let mark = target.firstIndex(of: "?") else {
            pairs = []
            return
        }
        pairs = target[target.index(after: mark)...].split(separator: "&").map { pair in
            let parts = pair.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
            let value = parts.count > 1 ? Self.decode(parts[1]) : Data()
            return (String(bytes: Self.decode(parts[0]), encoding: .utf8) ?? "", value)
        }
    }

    private static func decode(_ text: Substring) -> Data {
        var bytes = Data()
        var index = text.utf8.startIndex
        let utf8 = text.utf8
        while index < utf8.endIndex {
            let byte = utf8[index]
            let next = utf8.index(after: index)
            if byte == UInt8(ascii: "%"), utf8.distance(from: next, to: utf8.endIndex) >= 2,
                let value = UInt8(String(text[next..<utf8.index(next, offsetBy: 2)]), radix: 16)
            {
                bytes.append(value)
                index = utf8.index(next, offsetBy: 2)
                continue
            }
            bytes.append(byte == UInt8(ascii: "+") ? UInt8(ascii: " ") : byte)
            index = next
        }
        return bytes
    }

    func data(_ name: String) -> Data? { pairs.first { $0.name == name }?.value }

    func all(_ name: String) -> Array<String> { pairs.filter { $0.name == name }.map { String(bytes: $0.value, encoding: .utf8) ?? "" } }

    func string(_ name: String) -> String? { data(name).map { String(bytes: $0, encoding: .utf8) ?? "" } }

    func has(_ name: String) -> Bool { data(name) != nil }
}

nonisolated extension ServerConnection {
    func respondAsWPT(method: String, target: String, headers: [String: String], body: Data) -> Bool {
        let raw = String(target.split(separator: "?", maxSplits: 1)[0])
        let path = URL(string: "http://localhost\(raw)")?.standardized.path() ?? raw
        let query = WPTQuery(target)
        switch path {
        case "/fetch/api/resources/inspect-headers.py":
            var response = ["content-type": "text/plain"]
            for name in (query.string("headers") ?? "").split(separator: "|") {
                if let value = headers[name.lowercased()] { response["x-request-\(name)"] = value }
            }
            respond(200, response, Data())
        case "/fetch/api/resources/redirect.py":
            redirect(method: method, query: query)
        case "/common/redirect.py":
            respond(Int(query.string("status") ?? "") ?? 302, ["location": query.string("location") ?? ""], Data())
        case "/fetch/api/resources/status.py":
            let code = Int(query.string("code") ?? "") ?? 200
            let response = ["content-type": query.string("type") ?? "", "x-request-method": method]
            respond(code, response, query.data("content") ?? Data(), reason: query.string("text") ?? "OMG")
        case "/fetch/api/resources/method.py":
            var response = ["x-request-method": method]
            for name in ["content-type", "content-length", "content-encoding", "content-language", "content-location"] {
                response["x-request-\(name)"] = headers[name] ?? "NO"
            }
            respond(200, response, body)
        case "/fetch/api/resources/echo-content.py":
            let response = [
                "x-request-method": method, "x-request-content-length": headers["content-length"] ?? "NO",
                "x-request-content-type": headers["content-type"] ?? "NO", "content-type": "text/plain",
            ]
            respond(200, response, body)
        case "/fetch/api/resources/trickle.py":
            trickle(query: query)
        case "/fetch/api/resources/infinite-slow-response.py":
            slowly(query: query)
        case "/fetch/api/resources/stash-put.py":
            stash.values[query.string("key") ?? ""] = query.string("value") ?? ""
            respond(200, ["access-control-allow-origin": "*"], Data("done".utf8))
        case "/fetch/api/resources/stash-take.py":
            let value = stash.values.removeValue(forKey: query.string("key") ?? "")
            let json = (value.flatMap { try? JSONEncoder().encode($0) }) ?? Data("null".utf8)
            respond(200, ["content-type": "application/json", "access-control-allow-origin": "*"], json)
        case "/fetch/api/resources/clean-stash.py":
            let isTaken = stash.values.removeValue(forKey: query.string("token") ?? "") != nil
            respond(200, [:], Data((isTaken ? "1" : "0").utf8))
        default:
            return respondAsEventSource(path: path, query: query, headers: headers)
        }
        return true
    }

    private func respondAsEventSource(path: String, query: WPTQuery, headers: [String: String]) -> Bool {
        switch path {
        case "/eventsource/resources/message.py":
            var body = query.data("message") ?? Data("data: data".utf8)
            body.append(Data((query.string("newline") == "none" ? "\n" : "\n\n\n").utf8))
            let mime = query.string("mime") ?? "text/event-stream"
            let delay = (Double(query.string("sleep") ?? "") ?? 0) / 1000
            queue.asyncAfter(deadline: .now() + delay) { [self, body] in respond(200, ["content-type": mime], body) }
        case "/eventsource/resources/message2.py":
            let events = "data:msg\ndata: msg\n\n:\nfalsefield:msg\n\nfalsefield:msg\nData:data\n\ndata\n\ndata:end\n\n"
            stream(Array(repeating: Data(events.utf8), count: 3), delay: 2, headers: ["content-type": "text/event-stream"])
        case "/eventsource/resources/accept.event_stream", "/eventsource/resources/cache-control.event_stream":
            let name = path.hasSuffix("accept.event_stream") ? "accept" : "cache-control"
            respond(200, ["content-type": "text/event-stream"], Data("data: \(headers[name] ?? "")\n\n".utf8))
        case "/xhr/resources/content-in-chunks.py":
            let chunks = query.all("chunk").map { hex in
                Data(
                    stride(from: 0, to: hex.count - 1, by: 2).compactMap { offset in
                        let start = hex.index(hex.startIndex, offsetBy: offset)
                        return UInt8(hex[start..<hex.index(start, offsetBy: 2)], radix: 16)
                    })
            }
            stream(chunks, delay: 0.1, headers: ["content-type": query.string("type") ?? "text/plain"])
        case "/eventsource/resources/last-event-id.py":
            let body =
                if let last = headers["last-event-id"], !last.isEmpty {
                    Self.bytes("data: \(last)\n\n")
                } else {
                    Data("id: \(query.string("idvalue") ?? "\u{2026}")\nretry: 200\ndata: hello\n\n".utf8)
                }
            respond(200, ["content-type": "text/event-stream"], body)
        default:
            return false
        }
        return true
    }

    private func redirect(method: String, query: WPTQuery) {
        let token = query.string("token")
        let count = (token.flatMap { stash.values[$0] }.flatMap { Int($0) } ?? 0) + 1
        var headers = ["content-type": "text/plain", "cache-control": "no-cache", "access-control-allow-origin": "*"]
        if method == "OPTIONS" {
            respond(200, headers, Data())
            return
        }
        if var location = query.string("location") {
            let scheme = URL(string: location)?.scheme ?? ""
            if !query.has("simple"), ["", "http", "https"].contains(scheme) {
                let unreserved = CharacterSet(charactersIn: "-_.~").union(.alphanumerics)
                let encode = { (text: String) in text.addingPercentEncoding(withAllowedCharacters: unreserved) ?? "" }
                let pairs = query.pairs.map { "\(encode($0.name))=\(encode(String(bytes: $0.value, encoding: .utf8) ?? ""))" }
                location += location.contains("?") ? "&" : "?"
                location += pairs.joined(separator: "&") + "&count=\(count)"
            }
            headers["location"] = location
        }
        if let token { stash.values[token] = String(count) }
        let delay = (Double(query.string("delay") ?? "") ?? 0) / 1000
        queue.asyncAfter(deadline: .now() + delay) { [self, headers] in
            if let maximum = query.string("max_count").flatMap({ Int($0) }), token != nil, count > maximum {
                respond(200, [:], Data(String(count - 1).utf8))
            } else {
                respond(Int(query.string("redirect_status") ?? "") ?? 302, headers, Data())
            }
        }
    }

    private func trickle(query: WPTQuery) {
        let delay = (Double(query.string("ms") ?? "") ?? 500) / 1000
        let count = Int(query.string("count") ?? "") ?? 50
        let headers = query.has("notype") ? [:] : ["content-type": "text/plain"]
        queue.asyncAfter(deadline: .now() + delay) { [self] in
            stream(Array(repeating: Data("TEST_TRICKLE\n".utf8), count: count), delay: delay, headers: headers)
        }
    }

    private func slowly(query: WPTQuery) {
        let state = query.string("stateKey") ?? ""
        let abort = query.string("abortKey") ?? ""
        if !state.isEmpty { stash.values[state] = "open" }
        let headers = ["content-type": "text/plain", "transfer-encoding": "chunked", "connection": "close"]
        connection.send(content: head(200, headers), completion: .idempotent)
        drip(Data(repeating: UInt8(ascii: "."), count: 2048), state: state, abort: abort)
    }

    private func drip(_ chunk: Data, state: String, abort: String) {
        var frame = Data((String(chunk.count, radix: 16) + "\r\n").utf8)
        frame.append(chunk)
        frame.append(Data("\r\n".utf8))
        connection.send(
            content: frame,
            completion: .contentProcessed { [self] error in
                let isAborted = !abort.isEmpty && stash.values.removeValue(forKey: abort) != nil
                if error != nil || isAborted {
                    if !state.isEmpty { stash.values[state] = "closed" }
                    connection.cancel()
                    return
                }
                queue.asyncAfter(deadline: .now() + 0.01) { [self] in
                    drip(Data(".".utf8), state: state, abort: abort)
                }
            })
    }
}
