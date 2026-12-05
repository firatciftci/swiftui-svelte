import XCTest

enum Quiescence {
    private typealias Wait = @convention(c) (AnyObject, Selector, Bool, Bool) -> Void
    private static let selector = NSSelectorFromString("waitForQuiescenceIncludingAnimationsIdle:isPreEvent:")

    static func ignoringAnimations<Result>(_ body: () throws -> Result) rethrows -> Result {
        guard let process = NSClassFromString("XCUIApplicationProcess"), let method = class_getInstanceMethod(process, selector),
            method_getNumberOfArguments(method) == 4
        else { return try body() }
        let original = method_getImplementation(method)
        let wait = unsafeBitCast(original, to: Wait.self)
        let block: @convention(block) (AnyObject, Bool, Bool) -> Void = { process, _, isPreEvent in
            wait(process, selector, false, isPreEvent)
        }
        let replacement = imp_implementationWithBlock(block)
        method_setImplementation(method, replacement)
        defer {
            method_setImplementation(method, original)
            imp_removeBlock(replacement)
        }
        return try body()
    }
}
