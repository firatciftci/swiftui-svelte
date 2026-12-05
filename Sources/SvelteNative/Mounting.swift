import Foundation

#if canImport(UIKit)
    import QuartzCore
#endif

extension SvelteRuntime {
    func mount(_ component: String, props: String, actions: [String: ActionBody]) -> Int {
        let id = nextMountID
        nextMountID += 1
        mounts[id] = Mount(component: component, props: props, actions: actions)
        if !isStarted {
            start()
        } else if snapshot != nil {
            hydrate(id)
        } else {
            call("__svelteMount", arguments(for: id))
        }
        return id
    }

    func hydrate(_ id: Int) {
        guard let snapshot, let mount = mounts[id] else { return }
        self.snapshot = nil
        let props = (try? JSONValue(parsing: mount.props)) ?? .null
        let localization = Bundle.main.preferredLocalizations.first
        guard let commit = snapshot.commit(for: mount.component, props: props, environment: environment, localization: localization),
            store.showSnapshot(commit, mount: id, ownedNames: ownedNames)
        else {
            loadSource()
            return
        }
        NextFrame.run { [weak self] in self?.loadSource() }
    }

    func update(_ id: Int, props: String, actions: [String: ActionBody]) {
        guard let mount = mounts[id] else { return }
        mounts[id]?.actions = actions
        let names = actions.keys.sorted()
        let namesChanged = names != mount.actions.keys.sorted()
        guard mount.props != props || namesChanged else { return }
        mounts[id]?.props = props
        queueInputs()
        let arguments: Array<JSONValue> = [JSONValue(id), .string(props)]
        call("__svelteProps", namesChanged ? arguments + [.string(Self.json(names))] : arguments)
    }

    func unmount(_ id: Int) {
        guard mounts.removeValue(forKey: id) != nil else { return }
        if store.prerenderedRoot(of: id) != nil { dropSnapshot() }
        call("__svelteUnmount", [JSONValue(id)], waits: false)
    }

    func arguments(for id: Int) -> Array<JSONValue> {
        guard let mount = mounts[id] else { return [] }
        let hydrate = store.prerenderedRoot(of: id).map { ",\"hydrate\":\($0)" } ?? ""
        return [
            JSONValue(id), .string(mount.component),
            .string("{\"props\":\(mount.props),\"actions\":\(Self.json(mount.actions.keys.sorted()))\(hydrate)}"),
        ]
    }
}

extension SvelteRuntime {
    func dropSnapshot() {
        store.discardSnapshot()
        if let claimed = store.takeHydration() { releaseHeld(claimed: claimed) }
    }

    func releaseHeld(claimed: Set<Int>) {
        let dropped = heldInputs.subtracting(claimed)
        heldInputs = []
        inputs.keep { !dropped.contains($0) }
        let entries = held
        held = []
        for entry in entries { entry.replay(claimed.contains(entry.id)) }
        if !claimed.isEmpty { flushInputs() }
    }
}

#if canImport(UIKit)
    private final class NextFrame: NSObject {
        private let body: () -> Void

        private init(_ body: @escaping () -> Void) {
            self.body = body
        }

        static func run(_ body: @escaping () -> Void) {
            CADisplayLink(target: NextFrame(body), selector: #selector(fire)).add(to: .main, forMode: .common)
        }

        @objc private func fire(_ link: CADisplayLink) {
            link.invalidate()
            body()
        }
    }
#else
    private enum NextFrame {
        static func run(_ body: @escaping () -> Void) {
            DispatchQueue.main.async(execute: body)
        }
    }
#endif

enum MountPhase {
    case loading
    case mounted(Node)
    case incompatible
    case failed(ScriptError)
    case unresponsive
}
