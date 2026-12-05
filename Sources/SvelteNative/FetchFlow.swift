import Foundation
import Synchronization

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
