import XCTest

final class FormsAcceptanceTests: BenchTestCase {
    func testForms1ShowsEveryErrorOnAnEmptySubmit() {
        tap("forms.submit")
        expectLabel("forms.name.error", "Enter your name.")
        expectLabel("forms.email.error", "Enter an email address like name@example.com.")
        expectLabel("forms.password.error", "Use at least 8 characters.")
        expectAbsent("forms.done.title")
    }

    func testForms2ChecksTheEmailFormat() {
        type("ada@example", into: "forms.email")
        tap("forms.submit")
        expectElement("forms.email.error")
        replaceText(in: "forms.email", with: "ada@example.com")
        expectAbsent("forms.email.error")
    }

    func testForms3ChecksThePasswordLength() {
        type("1234567", into: "forms.password")
        tap("forms.submit")
        expectElement("forms.password.error")
        type("12345678", into: "forms.password")
        expectAbsent("forms.password.error")
    }

    func testForms4CompletesASignUp() {
        type("Ada Okafor", into: "forms.name")
        type("ada@example.com", into: "forms.email")
        type("correct-horse", into: "forms.password")
        tap("forms.plan.pro")
        tap("forms.newsletter")
        tap("forms.submit")
        expectLabel("forms.done.title", "Welcome, Ada Okafor!")
        expectLabel("forms.done.summary", "Plan: Pro. Newsletter: on.")
    }

    func testForms5KeepsValuesWhenEditing() {
        type("Ada Okafor", into: "forms.name")
        type("ada@example.com", into: "forms.email")
        type("correct-horse", into: "forms.password")
        tap("forms.plan.pro")
        tap("forms.newsletter")
        tap("forms.submit")
        tap("forms.done.edit")
        expectValue("forms.name", "Ada Okafor")
        expectLabel("forms.summary", "Plan: Pro. Newsletter: on.")
        expectSelected("forms.plan.pro")
    }

    func testForms6ShowsTheDefaults() {
        expectLabel("forms.summary", "Plan: Free. Newsletter: off.")
        expectSelected("forms.plan.free")
        expectSwitch("forms.newsletter", on: false)
    }
}
