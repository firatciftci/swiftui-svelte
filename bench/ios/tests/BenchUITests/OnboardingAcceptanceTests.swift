import XCTest

final class OnboardingAcceptanceTests: BenchTestCase {
    func testOnboarding1ShowsTheFirstPage() {
        expectLabel("onboarding.page.0.title", "Track your week")
        expectLabel("onboarding.progress", "1 of 3")
    }

    func testOnboarding2MovesBetweenPages() {
        tap("onboarding.next")
        expectLabel("onboarding.page.1.title", "Share with your team")
        expectLabel("onboarding.progress", "2 of 3")
        swipeLeft(on: "onboarding.pager")
        expectLabel("onboarding.page.2.title", "Ready when you are")
    }

    func testOnboarding3ShowsStartOnTheLastPage() {
        tap("onboarding.next")
        swipeLeft(on: "onboarding.pager")
        expectElement("onboarding.start")
        expectAbsent("onboarding.next")
    }

    func testOnboarding4SkipsToHome() {
        tap("onboarding.skip")
        expectLabel("onboarding.home.title", "Welcome home")
    }

    func testOnboarding5RemembersCompletion() {
        tap("onboarding.next")
        swipeLeft(on: "onboarding.pager")
        tap("onboarding.start")
        relaunchKeepingState()
        expectElement("onboarding.home.title")
    }

    func testOnboarding6RestartsFromTheFirstPage() {
        tap("onboarding.skip")
        tap("onboarding.restart")
        expectLabel("onboarding.page.0.title", "Track your week")
    }
}
