import Network
@_spi(Diagnostics) import SvelteNative
import SwiftUI
import TipKit

@MainActor
final class HostControl {
    private struct Command: Decodable {
        struct Reset: Decodable {
            let catalog: String?
        }

        let reset: Reset?
    }

    private struct Reply: Encodable {
        var arguments: Array<String>?
        var refused: String?
    }

    private let connection: NWConnection
    private let session: HostSession
    private var buffer = Data()

    private static var current: HostControl?

    static func connect(to session: HostSession) {
        #if DEBUG
            let environment = ProcessInfo.processInfo.environment
            guard environment["SVELTE_SOURCE"] == nil, let value = environment["SVELTE_HOST_CONTROL"], let port = NWEndpoint.Port(value)
            else { return }
            current = HostControl(port: port, session: session)
        #endif
    }

    private init(port: NWEndpoint.Port, session: HostSession) {
        self.session = session
        connection = NWConnection(host: "127.0.0.1", port: port, using: .tcp)
        connection.start(queue: .main)
        send(Reply(arguments: Array(ProcessInfo.processInfo.arguments.dropFirst())))
        receive()
    }

    private func receive() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            MainActor.assumeIsolated {
                guard let self else { return }
                if let data { self.buffer.append(data) }
                while let end = self.buffer.firstIndex(of: 10) {
                    let line = self.buffer[..<end]
                    self.buffer.removeSubrange(...end)
                    if let command = try? JSONDecoder().decode(Command.self, from: line) {
                        Task { await self.handle(command) }
                    }
                }
                if isComplete || error != nil {
                    self.connection.cancel()
                } else {
                    self.receive()
                }
            }
        }
    }

    private func handle(_ command: Command) async {
        if let reset = command.reset {
            send(Reply(refused: await session.reset(catalog: reset.catalog)))
        }
    }

    private func send(_ reply: Reply) {
        guard var data = try? JSONEncoder().encode(reply) else { return }
        data.append(10)
        connection.send(content: data, completion: .contentProcessed { _ in })
    }
}

@MainActor
@Observable
final class HostSession {
    private struct Claimed {
        weak var runtime: SvelteRuntime?
    }

    private(set) var generation = 0
    private(set) var props: [String: JSONValue]
    @ObservationIgnored private let make: () -> SvelteRuntime
    @ObservationIgnored private var spare: SvelteRuntime?
    @ObservationIgnored private var claimed: Array<Claimed> = []

    init(props: [String: JSONValue], make: @escaping () -> SvelteRuntime) {
        self.props = props
        self.make = make
    }

    func prepare() {
        let runtime = make()
        runtime.start()
        spare = runtime
    }

    func claim() -> SvelteRuntime {
        let runtime = spare ?? make()
        spare = nil
        claimed = claimed.filter { $0.runtime != nil } + [Claimed(runtime: runtime)]
        return runtime
    }

    func reset(catalog: String?) async -> String? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        guard scenes.count == 1, let scene = scenes.first else { return "The app has \(scenes.count) scenes." }
        for window in scene.windows {
            window.endEditing(true)
            if let root = window.rootViewController, root.presentedViewController != nil {
                await withCheckedContinuation { continuation in root.dismiss(animated: false) { continuation.resume() } }
            }
        }
        if let window = scene.windows.first(where: { $0.rootViewController?.presentedViewController != nil }) {
            return "\(window) still presents a view controller."
        }
        do {
            try Tips.resetDatastore()
        } catch {
            return "TipKit's datastore can't be reset: \(error)"
        }
        for window in scene.windows { window.overrideUserInterfaceStyle = .unspecified }
        for entry in claimed { entry.runtime?.stop() }
        claimed = []
        SvelteRuntime.clearStorage(SvelteHostApp.storageName)
        props = catalog.map { ["catalog": .string($0)] } ?? [:]
        prepare()
        generation += 1
        let deadline = ContinuousClock.now + .seconds(10)
        while claimed.first?.runtime?.isMounted != true {
            guard ContinuousClock.now < deadline else { return "The app didn't mount within 10 seconds." }
            try? await Task.sleep(for: .milliseconds(10))
        }
        _ = await FrameProbe.nextCommit()
        _ = await FrameProbe.nextCommit()
        return nil
    }
}
