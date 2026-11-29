import Testing

@testable import SvelteSwiftUI

@MainActor
struct NavigationLinkTests {
    @Test func addsALinksValueToTheEndOfThePath() {
        #expect(StackPath.pushing(.string("pears"), onto: nil) == .array([.string("pears")]))
        #expect(StackPath.pushing(.number(2), onto: .array([.string("a")])) == .array([.string("a"), .number(2)]))
        #expect(StackPath.pushing(.string("b"), onto: .string("oops")) == .array([.string("b")]))
    }

    @Test func keepsThePathUpToTheScreensThatAreLeft() {
        let path = JSONValue.array([.string("a"), .string("b"), .string("c")])
        #expect(StackPath.popping(path, to: 1) == .array([.string("a")]))
        #expect(StackPath.popping(path, to: 0) == .array([]))
        #expect(StackPath.popping(path, to: 5) == path)
        #expect(StackPath.popping(nil, to: 0) == nil)
    }

    @Test func findsTheLinkThatTheUserTapped() {
        #expect(StackPath.tappedLink(in: [4, 7, StackPath.value(forLink: 12)], pushed: [4, 7]) == 12)
        #expect(StackPath.tappedLink(in: [4, 7], pushed: [4, 7]) == nil)
        #expect(StackPath.tappedLink(in: [4], pushed: [4, 7]) == nil)
        #expect(StackPath.tappedLink(in: [4, 7, 9], pushed: [4, 7]) == nil)
    }
}
