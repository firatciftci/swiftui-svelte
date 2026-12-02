import XCTest

final class SettingsAcceptanceTests: BenchTestCase {
    func testSettings1ShowsTheDefaults() {
        expectValue("settings.name", "Sam Rivera")
        expectSwitch("settings.notifications", on: true)
        expectSwitch("settings.digest", on: false)
        expectLabel("settings.theme.value", "System")
        expectLabel("settings.textsize.value", "3")
    }

    func testSettings2TogglesTheSwitches() {
        tap("settings.notifications")
        expectSwitch("settings.notifications", on: false)
        tap("settings.digest")
        expectSwitch("settings.digest", on: true)
    }

    func testSettings3ChangesTheTheme() {
        tap("settings.theme.dark")
        expectLabel("settings.theme.value", "Dark")
        expectSelected("settings.theme.dark")
    }

    func testSettings4ClampsTheTextSize() {
        tap("settings.textsize.increment")
        tap("settings.textsize.increment")
        expectLabel("settings.textsize.value", "5")
        tap("settings.textsize.increment")
        expectLabel("settings.textsize.value", "5")
    }

    func testSettings5KeepsValuesAcrossLaunches() {
        replaceText(in: "settings.name", with: "Jordan Lee")
        tap("settings.notifications")
        tap("settings.theme.dark")
        relaunchKeepingState()
        expectValue("settings.name", "Jordan Lee")
        expectSwitch("settings.notifications", on: false)
        expectLabel("settings.theme.value", "Dark")
    }

    func testSettings6SignsOutAfterConfirming() {
        tap("settings.signout")
        tap("settings.signout.cancel")
        expectLabel("settings.account.state", "Signed in")
        tap("settings.signout")
        tap("settings.signout.confirm")
        expectLabel("settings.account.state", "Signed out")
    }

    func testSettings7ShowsTheAboutScreen() {
        tap("settings.about")
        expectLabel("settings.about.version", "Version 1.0 (1)")
        tap("settings.about.close")
        expectElement("settings.name")
    }
}
