import Foundation
import JavaScriptCore
import Synchronization

nonisolated final class NetworkClient {
    private struct Fetch {
        let id: Int
        let onResponse: JSValue
        let onData: JSValue
        let onEnd: JSValue
        let redirect: String
        let credentials: String
        let isStored: Bool
        let timeout: Double?
        var redirected = false
        var isOpaqueRedirect = false
        var isPaused = false
        var isWatched = false
        var lastActivity = Duration.zero
    }

    private struct Socket {
        let task: URLSessionWebSocketTask
        let handlers: JSValue
        var isOpen = false
        var isClosed = false
        var expectsNoStatus = false
    }

    private let flow: FetchFlow
    weak var engine: ScriptEngine?
    var ticker = Ticker(SuspendingClock())
    private var fetchSession: URLSession?
    private var socketSession: URLSession?
    private var fetches: [Int: Fetch] = [:]
    private var fetchTasks: [Int: URLSessionTask] = [:]
    private var bodies: [Int: BodyStream] = [:]
    private var sockets: [Int: Socket] = [:]
    private var socketIDs: [Int: Int] = [:]
    private(set) var watchdogs = 0
    var origin: String?

    init(flow: FetchFlow) {
        self.flow = flow
    }

    private func session(_ stored: inout URLSession?, concurrentEvents: Int) -> URLSession {
        if let stored { return stored }
        let events = OperationQueue()
        events.maxConcurrentOperationCount = concurrentEvents
        let session = URLSession(configuration: .default, delegate: SessionEvents(engine: engine, flow: flow), delegateQueue: events)
        stored = session
        return session
    }

    func reset() {
        flow.forgetAll()
        fetchSession?.invalidateAndCancel()
        socketSession?.invalidateAndCancel()
        fetchSession = nil
        socketSession = nil
        fetches = [:]
        fetchTasks = [:]
        for body in bodies.values { body.close() }
        bodies = [:]
        sockets = [:]
        socketIDs = [:]
    }

    struct FetchCallbacks {
        let onResponse: JSValue
        let onData: JSValue
        let onEnd: JSValue
    }

    func fetch(id: Int, json: String, body: JSValue, callbacks: FetchCallbacks) {
        let onEnd = callbacks.onEnd
        guard let request = try? JSONDecoder().decode(FetchRequest.self, from: Data(json.utf8)),
            let url = URL(string: request.url)
        else {
            onEnd.call(withArguments: [["message": "Invalid request"]])
            return
        }
        var urlRequest = Self.urlRequest(request, to: url, from: origin)
        if body.isObject, !body.isTypedArray {
            let stream = BodyStream(pull: body)
            bodies[id] = stream
            urlRequest.httpBodyStream = stream.input
        } else {
            urlRequest.httpBody = body.bytes
        }
        let task = session(&fetchSession, concurrentEvents: OperationQueue.defaultMaxConcurrentOperationCount)
            .dataTask(with: urlRequest)
        fetches[task.taskIdentifier] = Fetch(
            id: id, onResponse: callbacks.onResponse, onData: callbacks.onData, onEnd: onEnd, redirect: request.redirect,
            credentials: request.credentials, isStored: request.cache != "no-store", timeout: Self.idleTimeout(request))
        fetchTasks[id] = task
        flow.start(task)
        task.resume()
        armTimeout(task)
    }

    static func idleTimeout(_ request: FetchRequest) -> Double? {
        request.timeout.flatMap { $0 > 0 ? $0 / 1000 : nil }
    }

    static func setCookies(_ joined: String) -> Array<String> {
        var cookies: Array<String> = []
        var start = joined.startIndex
        for index in joined.indices where joined[index] == "," {
            let name = joined[joined.index(after: index)...].drop { $0 == " " || $0 == "\t" }
            guard let end = name.firstIndex(where: { "=;,".contains($0) }), end > name.startIndex, name[end] == "=" else {
                continue
            }
            cookies.append(String(joined[start..<index]))
            start = name.startIndex
        }
        cookies.append(String(joined[start...]))
        return cookies
    }

    private func armTimeout(_ task: URLSessionTask) {
        guard var fetch = fetches[task.taskIdentifier], let timeout = fetch.timeout else { return }
        fetch.lastActivity = ticker.now()
        let isStarting = !fetch.isWatched && !fetch.isPaused
        if isStarting { fetch.isWatched = true }
        fetches[task.taskIdentifier] = fetch
        if isStarting { watch(task, until: fetch.lastActivity + .seconds(timeout)) }
    }

    private func watch(_ task: URLSessionTask, until deadline: Duration) {
        watchdogs += 1
        let sleep = ticker.sleep
        let wait = deadline - ticker.now()
        let engine = engine
        Task { [weak engine] in
            try? await sleep(wait)
            engine?.async { $0.network.checkTimeout(task) }
        }
    }

    private func checkTimeout(_ task: URLSessionTask) {
        guard let fetch = fetches[task.taskIdentifier], let timeout = fetch.timeout else { return }
        let deadline = fetch.lastActivity + .seconds(timeout)
        if fetch.isPaused {
            fetches[task.taskIdentifier]?.isWatched = false
            return
        }
        if deadline > ticker.now() {
            watch(task, until: deadline)
            return
        }
        fetches[task.taskIdentifier] = nil
        fetchTasks[fetch.id] = nil
        flow.forget(task)
        bodies.removeValue(forKey: fetch.id)?.close()
        fetch.onEnd.call(withArguments: [Self.failure(URLError(.timedOut)).object])
        task.cancel()
    }

    static let appOrigin = "sveltenative://\((Bundle.main.bundleIdentifier ?? "app").lowercased())"

    static func urlRequest(_ request: FetchRequest, to url: URL, from origin: String?) -> URLRequest {
        var urlRequest = URLRequest(url: url, timeoutInterval: .infinity)
        urlRequest.httpMethod = request.method
        for pair in request.headers where pair.count == 2 {
            urlRequest.addValue(pair[1], forHTTPHeaderField: pair[0])
        }
        if !["GET", "HEAD"].contains(request.method.uppercased()), urlRequest.value(forHTTPHeaderField: "Origin") == nil {
            urlRequest.setValue(appOrigin, forHTTPHeaderField: "Origin")
        }
        urlRequest.httpShouldHandleCookies = Self.sendsCookies(request.credentials, to: url, from: origin)
        urlRequest.cachePolicy =
            switch request.cache {
            case "no-store", "reload": .reloadIgnoringLocalCacheData
            case "no-cache": .reloadRevalidatingCacheData
            case "force-cache": .returnCacheDataElseLoad
            case "only-if-cached": .returnCacheDataDontLoad
            default: .useProtocolCachePolicy
            }
        return urlRequest
    }

    static func origin(of url: URL) -> String? {
        guard let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https",
            let host = url.host(percentEncoded: false)?.lowercased()
        else { return nil }
        return "\(scheme)://\(host):\(url.port ?? (scheme == "https" ? 443 : 80))"
    }

    static func sendsCookies(_ credentials: String, to url: URL?, from origin: String?) -> Bool {
        switch credentials {
        case "omit": false
        case "include": true
        default: origin != nil && url.flatMap(Self.origin(of:)) == origin
        }
    }

    static func failure(_ error: any Error) -> JSONValue {
        let nsError = error as NSError
        guard nsError.domain == NSURLErrorDomain else {
            return ["message": .string(nsError.localizedDescription), "code": .number(Double(nsError.code)), "name": "unknown"]
        }
        let name =
            switch URLError.Code(rawValue: nsError.code) {
            case .cannotConnectToHost: "cannotConnectToHost"
            case .cannotFindHost: "cannotFindHost"
            case .networkConnectionLost: "networkConnectionLost"
            case .notConnectedToInternet: "notConnectedToInternet"
            case .dnsLookupFailed: "dnsLookupFailed"
            case .timedOut: "timedOut"
            case .cancelled: "cancelled"
            default: "unknown"
            }
        return ["message": .string(nsError.localizedDescription), "code": .number(Double(nsError.code)), "name": .string(name)]
    }

    func cancelFetch(id: Int) {
        bodies.removeValue(forKey: id)?.close()
        guard let task = fetchTasks.removeValue(forKey: id) else { return }
        fetches[task.taskIdentifier] = nil
        flow.forget(task)
        task.cancel()
    }

    func pauseFetch(id: Int, isPaused: Bool) {
        guard let task = fetchTasks[id] else { return }
        flow.hold(task, isHeld: isPaused)
        fetches[task.taskIdentifier]?.isPaused = isPaused
        armTimeout(task)
    }

    func openSocket(id: Int, url: String, protocols: String, handlers: JSValue) {
        let list = (try? JSONDecoder().decode(Array<String>.self, from: Data(protocols.utf8))) ?? []
        guard let url = URL(string: url) else {
            handlers.invokeMethod("error", withArguments: ["Invalid URL"])
            handlers.invokeMethod("close", withArguments: [1006, "", false])
            return
        }
        let task = session(&socketSession, concurrentEvents: 1).webSocketTask(with: url, protocols: list)
        task.maximumMessageSize = 16 * 1024 * 1024
        sockets[id] = Socket(task: task, handlers: handlers)
        socketIDs[task.taskIdentifier] = id
        task.resume()
    }

    func send(id: Int, data: JSValue) {
        guard let socket = sockets[id], socket.isOpen else { return }
        let message: URLSessionWebSocketTask.Message
        let count: Int
        if let bytes = data.bytes {
            message = .data(bytes)
            count = bytes.count
        } else {
            let text = data.toString() ?? ""
            message = .string(text)
            count = text.utf8.count
        }
        let engine = engine
        socket.task.send(message) { error in
            engine?.async { $0.network.sent(count, on: id, error: error) }
        }
    }

    func sent(_ count: Int, on id: Int, error: (any Error)?) {
        guard var socket = sockets[id], !socket.isClosed else { return }
        guard let error else {
            socket.handlers.invokeMethod("sent", withArguments: [count])
            return
        }
        socket.isClosed = true
        sockets[id] = socket
        socket.handlers.invokeMethod("error", withArguments: [error.localizedDescription])
        socket.handlers.invokeMethod("close", withArguments: [1006, "", false])
        socket.task.cancel()
    }

    func closeSocket(id: Int, code: Int?, reason: String) {
        guard var socket = sockets[id], !socket.isClosed else { return }
        socket.expectsNoStatus = code == nil
        sockets[id] = socket
        let closeCode = URLSessionWebSocketTask.CloseCode(rawValue: code ?? 1000) ?? .normalClosure
        socket.task.cancel(with: closeCode, reason: reason.isEmpty ? nil : Data(reason.utf8))
    }

    private func receive(_ id: Int) {
        let engine = engine
        sockets[id]?.task.receive { result in
            engine?.async { $0.network.received(result, on: id) }
        }
    }

    func received(_ result: Result<URLSessionWebSocketTask.Message, any Error>, on id: Int) {
        guard let socket = sockets[id], !socket.isClosed, case .success(let message) = result
        else { return }
        switch message {
        case .string(let text):
            socket.handlers.invokeMethod("message", withArguments: [text])
        case .data(let data):
            if let context = socket.handlers.context {
                socket.handlers.invokeMethod("message", withArguments: [context.bytes(data)])
            }
        @unknown default:
            break
        }
        receive(id)
    }

    func didReceive(_ response: URLResponse, task: URLSessionTask) {
        armTimeout(task)
        guard let fetch = fetches[task.taskIdentifier] else { return }
        if fetch.isOpaqueRedirect {
            let meta = ResponseMeta(
                status: 0, type: "opaqueredirect", url: task.originalRequest?.url?.absoluteString ?? "", redirected: false, headers: [])
            fetch.onResponse.call(withArguments: [meta.json])
            return
        }
        var headers: Array<Array<String>> = []
        let status: Int
        if let response = response as? HTTPURLResponse {
            status = response.statusCode
            for (name, value) in response.allHeaderFields {
                let name = String(describing: name).lowercased()
                let value = String(describing: value)
                let values = name == "set-cookie" ? Self.setCookies(value) : [value]
                headers.append(contentsOf: values.map { [name, $0] })
            }
        } else {
            status = 200
            if let type = response.mimeType {
                headers.append(["content-type", type + (response.textEncodingName.map { ";charset=\($0)" } ?? "")])
            }
            if response.expectedContentLength >= 0 {
                headers.append(["content-length", String(response.expectedContentLength)])
            }
        }
        let meta = ResponseMeta(
            status: status, type: nil, url: response.url?.absoluteString ?? task.originalRequest?.url?.absoluteString ?? "",
            redirected: fetch.redirected, headers: headers)
        fetch.onResponse.call(withArguments: [meta.json])
    }

    func didReceive(_ data: Data, task: URLSessionTask) {
        defer { flow.delivered(data.count, by: task) }
        armTimeout(task)
        guard let fetch = fetches[task.taskIdentifier], !fetch.isOpaqueRedirect, let context = fetch.onData.context else { return }
        fetch.onData.call(withArguments: [context.bytes(data)])
    }

    func cachedResponse(_ response: CachedURLResponse, for task: URLSessionTask) -> CachedURLResponse? {
        fetches[task.taskIdentifier]?.isStored == false ? nil : response
    }

    func redirect(task: URLSessionTask, to proposed: URLRequest, status: Int) -> URLRequest? {
        armTimeout(task)
        guard var fetch = fetches[task.taskIdentifier] else { return proposed }
        let method = task.currentRequest?.httpMethod?.uppercased() ?? "GET"
        let becomesGet =
            ([301, 302].contains(status) && method == "POST") || (status == 303 && !["GET", "HEAD"].contains(method))
        let resendsStream = bodies[fetch.id] != nil && !becomesGet
        let isHTTP = ["http", "https"].contains(proposed.url?.scheme?.lowercased() ?? "")
        switch fetch.redirect {
        case "manual":
            fetch.isOpaqueRedirect = true
            fetches[task.taskIdentifier] = fetch
            return nil
        case "error",
            _ where resendsStream || !isHTTP:
            fetches[task.taskIdentifier] = nil
            fetchTasks[fetch.id] = nil
            flow.forget(task)
            bodies.removeValue(forKey: fetch.id)?.close()
            let message =
                switch true {
                case resendsStream: "a streamed request body can't be sent again after a redirect"
                case !isHTTP: "a redirect can only lead to an http or https URL"
                default: "unexpected redirect"
                }
            fetch.onEnd.call(withArguments: [["message": message]])
            task.cancel()
            return nil
        default:
            fetch.redirected = true
            fetches[task.taskIdentifier] = fetch
            var request = proposed
            request.httpMethod = becomesGet ? "GET" : method
            if becomesGet {
                request.httpBody = nil
                for name in ["Content-Encoding", "Content-Language", "Content-Location", "Content-Type"] {
                    request.setValue(nil, forHTTPHeaderField: name)
                }
            }
            let sameOrigin = task.currentRequest?.url?.hasOrigin(of: request.url) == true
            request.setValue(
                sameOrigin ? task.currentRequest?.value(forHTTPHeaderField: "Authorization") : nil, forHTTPHeaderField: "Authorization")
            request.httpShouldHandleCookies = Self.sendsCookies(fetch.credentials, to: request.url, from: origin)
            return request
        }
    }

    func didComplete(task: URLSessionTask, error: (any Error)?) {
        if let fetch = fetches.removeValue(forKey: task.taskIdentifier) {
            fetchTasks[fetch.id] = nil
            flow.forget(task)
            bodies.removeValue(forKey: fetch.id)?.close()
            fetch.onEnd.call(withArguments: [error.map { Self.failure($0).object } ?? NSNull()])
            return
        }
        guard let id = socketIDs.removeValue(forKey: task.taskIdentifier), var socket = sockets[id] else { return }
        sockets[id] = nil
        guard !socket.isClosed else { return }
        socket.isClosed = true
        let isTooBig = (error as? POSIXError)?.code == .EMSGSIZE
        let message = isTooBig ? "A message is larger than 16 MiB" : error?.localizedDescription ?? "The connection closed"
        socket.handlers.invokeMethod("error", withArguments: [message])
        socket.handlers.invokeMethod("close", withArguments: [isTooBig ? 1009 : 1006, "", false])
    }

    func didOpen(task: URLSessionWebSocketTask, protocol name: String?) {
        guard let id = socketIDs[task.taskIdentifier], var socket = sockets[id] else { return }
        socket.isOpen = true
        sockets[id] = socket
        socket.handlers.invokeMethod("open", withArguments: [name ?? ""])
        receive(id)
    }

    func didClose(task: URLSessionWebSocketTask, code: URLSessionWebSocketTask.CloseCode, reason: Data?) {
        guard let id = socketIDs[task.taskIdentifier], var socket = sockets[id], !socket.isClosed else { return }
        socket.isClosed = true
        sockets[id] = socket
        let text = reason.flatMap { String(bytes: $0, encoding: .utf8) } ?? ""
        let status = socket.expectsNoStatus && code == .normalClosure && text.isEmpty ? 1005 : code.rawValue
        socket.handlers.invokeMethod("close", withArguments: [status, text, true])
    }
}

nonisolated private final class SessionEvents: NSObject, URLSessionDataDelegate, URLSessionWebSocketDelegate, Sendable {
    private weak let engine: ScriptEngine?
    private let flow: FetchFlow

    init(engine: ScriptEngine?, flow: FetchFlow) {
        self.engine = engine
        self.flow = flow
    }

    func urlSession(
        _: URLSession, dataTask: URLSessionDataTask, didReceive response: URLResponse,
        completionHandler: @escaping @Sendable (URLSession.ResponseDisposition) -> Void
    ) {
        engine?.async { $0.network.didReceive(response, task: dataTask) }
        completionHandler(.allow)
    }

    func urlSession(
        _: URLSession, dataTask: URLSessionDataTask, willCacheResponse proposedResponse: CachedURLResponse,
        completionHandler: @escaping @Sendable (CachedURLResponse?) -> Void
    ) {
        guard let engine else {
            completionHandler(proposedResponse)
            return
        }
        engine.async { completionHandler($0.network.cachedResponse(proposedResponse, for: dataTask)) }
    }

    func urlSession(_: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
        guard let engine else { return }
        flow.received(data.count, by: dataTask)
        engine.async { $0.network.didReceive(data, task: dataTask) }
    }

    func urlSession(
        _: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
        newRequest request: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void
    ) {
        guard let engine else {
            completionHandler(request)
            return
        }
        let status = response.statusCode
        engine.async { completionHandler($0.network.redirect(task: task, to: request, status: status)) }
    }

    func urlSession(
        _: URLSession, task _: URLSessionTask, needNewBodyStream completionHandler: @escaping @Sendable (InputStream?) -> Void
    ) {
        completionHandler(nil)
    }

    func urlSession(_: URLSession, task: URLSessionTask, didCompleteWithError error: (any Error)?) {
        engine?.async { $0.network.didComplete(task: task, error: error) }
    }

    func urlSession(
        _: URLSession, webSocketTask: URLSessionWebSocketTask, didOpenWithProtocol protocol: String?
    ) {
        engine?.async { $0.network.didOpen(task: webSocketTask, protocol: `protocol`) }
    }

    func urlSession(
        _: URLSession, webSocketTask: URLSessionWebSocketTask,
        didCloseWith closeCode: URLSessionWebSocketTask.CloseCode, reason: Data?
    ) {
        engine?.async { $0.network.didClose(task: webSocketTask, code: closeCode, reason: reason) }
    }
}

nonisolated private struct ResponseMeta: Encodable {
    let status: Int
    let type: String?
    let url: String
    let redirected: Bool
    let headers: Array<Array<String>>

    var json: String {
        (try? BridgeJSON.encoder().encode(self)).flatMap { String(bytes: $0, encoding: .utf8) } ?? "{}"
    }
}

nonisolated private final class BodyStream: NSObject, StreamDelegate {
    let input: InputStream
    private let output: OutputStream
    private let pull: JSValue
    private var pending = Data()
    private var isWaiting = false
    private var isEnded = false
    private var isClosed = false

    init(pull: JSValue) {
        var input: InputStream?
        var output: OutputStream?
        Stream.getBoundStreams(withBufferSize: 1 << 16, inputStream: &input, outputStream: &output)
        self.input = input ?? InputStream(data: Data())
        self.output = output ?? OutputStream(toMemory: ())
        self.pull = pull
        super.init()
        self.output.delegate = self
        self.output.schedule(in: .current, forMode: .default)
        self.output.open()
    }

    func stream(_: Stream, handle event: Stream.Event) {
        if event.contains(.errorOccurred) || event.contains(.endEncountered) {
            close()
        } else if event.contains(.hasSpaceAvailable) {
            flush()
        }
    }

    private func flush() {
        while !pending.isEmpty, output.hasSpaceAvailable {
            let written = pending.withUnsafeBytes { buffer in
                buffer.baseAddress.map { output.write($0.assumingMemoryBound(to: UInt8.self), maxLength: buffer.count) } ?? 0
            }
            guard written > 0 else {
                if written < 0 { close() }
                return
            }
            pending = pending.dropFirst(written)
        }
        guard pending.isEmpty, !isClosed, !isWaiting else { return }
        if isEnded {
            close()
        } else {
            isWaiting = true
            let deliver: @convention(block) (JSValue) -> Void = { [weak self] chunk in self?.receive(chunk) }
            pull.call(withArguments: [deliver])
        }
    }

    private func receive(_ chunk: JSValue) {
        guard isWaiting, !isClosed else { return }
        isWaiting = false
        if let bytes = chunk.bytes { pending = bytes } else { isEnded = true }
        flush()
    }

    func close() {
        guard !isClosed else { return }
        isClosed = true
        output.delegate = nil
        output.close()
        output.remove(from: .current, forMode: .default)
    }
}

nonisolated final class FetchFlow: Sendable {
    private struct State {
        var backlog = 0
        var isHeld = false
        var isSuspended = false
        var strays = 0

        var isFull: Bool { isHeld || backlog >= FetchFlow.backlogLimit }
    }

    private static let backlogLimit = 1 << 20
    private static let strayLimit = 4 << 20
    private let states = Mutex<[ObjectIdentifier: State]>([:])
    let suspended = Atomic<Int>(0)

    func start(_ task: URLSessionTask) {
        states.withLock { $0[ObjectIdentifier(task)] = State() }
    }

    func forget(_ task: URLSessionTask) {
        let state = states.withLock { $0.removeValue(forKey: ObjectIdentifier(task)) }
        if state?.isSuspended == true { suspended.subtract(1, ordering: .relaxed) }
    }

    func forgetAll() {
        states.withLock { $0 = [:] }
        suspended.store(0, ordering: .relaxed)
    }

    func hold(_ task: URLSessionTask, isHeld: Bool) {
        update(task) { $0.isHeld = isHeld }
    }

    func received(_ count: Int, by task: URLSessionTask) {
        update(task) { state in
            state.backlog += count
            guard state.isSuspended else { return }
            state.strays += count
            guard state.strays >= Self.strayLimit else { return }
            state.strays = 0
            task.resume()
            task.suspend()
        }
    }

    func delivered(_ count: Int, by task: URLSessionTask) {
        update(task) { $0.backlog -= count }
    }

    private func update(_ task: URLSessionTask, _ change: (inout State) -> Void) {
        states.withLock { states in
            let key = ObjectIdentifier(task)
            guard var state = states[key] else { return }
            change(&state)
            if state.isFull != state.isSuspended {
                state.isSuspended = state.isFull
                if state.isSuspended {
                    task.suspend()
                    suspended.add(1, ordering: .relaxed)
                } else {
                    task.resume()
                    suspended.subtract(1, ordering: .relaxed)
                }
            }
            states[key] = state
        }
    }
}

nonisolated extension NetworkClient {
    struct FetchRequest: Decodable {
        let url: String
        let method: String
        let headers: Array<Array<String>>
        let redirect: String
        let credentials: String
        let cache: String
        let timeout: Double?
    }

    struct Ticker {
        let now: @Sendable () -> Duration
        let sleep: @Sendable (Duration) async throws -> Void

        init(_ clock: some Clock<Duration>) {
            let origin = clock.now
            now = { origin.duration(to: clock.now) }
            sleep = { try await clock.sleep(for: $0) }
        }
    }
}

nonisolated extension URL {
    func hasOrigin(of other: URL?) -> Bool {
        func origin(_ url: URL) -> Array<String?> {
            let scheme = url.scheme?.lowercased()
            return [scheme, url.host?.lowercased(), String(url.port ?? (scheme == "https" ? 443 : 80))]
        }
        return other.map(origin) == origin(self)
    }
}
