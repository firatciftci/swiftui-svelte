import Foundation
import Testing

@testable import SvelteNative

@MainActor
func element(_ id: Int, _ name: String, _ attributes: [String: JSONValue] = [:], _ children: Array<Node> = []) -> Node {
    let node = Node(id: id, kind: .element, name: name, text: "")
    node.setOwnAttributes(attributes)
    node.children = children
    return node
}

@MainActor
func recordingRuntime() throws -> SvelteRuntime {
    try runtime(
        mountScript + """
            globalThis.events = [];
            globalThis.__svelteDispatch = (id, type, payload) => events.push([id, type, payload]);

            """)
}

@MainActor
func recorded(_ runtime: SvelteRuntime) -> String? {
    runtime.settle()
    guard let json = runtime.evaluate({ $0.evaluateScript("JSON.stringify(events)")?.toString() }) else { return nil }
    return json
}

@MainActor
struct FormsTests {
    private let english = Locale(identifier: "en_US")

    private func message(_ control: Node) -> String? {
        Forms.firstInvalid(in: element(100, "form", [:], [control]), locale: english)?.message
    }

    @Test func reportsTheFirstFailedConstraintOfATextField() {
        #expect(message(element(1, "input", ["required": .bool(true)])) == "Fill out this field.")
        #expect(message(element(1, "input", ["value": .string("")])) == nil)
        #expect(message(element(1, "input", ["value": .string("ab"), "minlength": .number(3)])) == "Use at least 3 characters.")
        #expect(message(element(1, "input", ["value": .string("abcd"), "maxlength": .number(3)])) == "Use no more than 3 characters.")
        #expect(message(element(1, "input", ["value": .string("ab1"), "pattern": .string("[a-z]+")])) == "Match the requested format.")
        #expect(message(element(1, "input", ["value": .string("abc"), "pattern": .string("[a-z]+")])) == nil)
        #expect(message(element(1, "input", ["type": .string("email"), "value": .string("ada")])) == "Enter an email address.")
        #expect(message(element(1, "input", ["type": .string("email"), "value": .string("ada@example.com")])) == nil)
        #expect(message(element(1, "input", ["type": .string("url"), "value": .string("example")])) == "Enter a URL.")
        #expect(message(element(1, "textarea", ["required": .bool(true)])) == "Fill out this field.")
    }

    @Test func formatsNumberAndDateBoundsForTheLocale() {
        let number = ["type": JSONValue.string("number"), "min": .number(5), "max": .number(1500)]
        #expect(message(element(1, "input", number.merging(["value": .number(2)]) { $1 })) == "Enter 5 or more.")
        #expect(message(element(1, "input", number.merging(["value": .number(2000)]) { $1 })) == "Enter 1,500 or less.")
        #expect(message(element(1, "input", number.merging(["value": .number(7)]) { $1 })) == nil)
        let date = ["type": JSONValue.string("date"), "min": .string("2026-03-01")]
        #expect(message(element(1, "input", date.merging(["value": .string("2026-02-28")]) { $1 })) == "Enter Mar 1, 2026 or later.")
        #expect(message(element(1, "input", date.merging(["value": .string("2026-03-01")]) { $1 })) == nil)
    }

    @Test func checksBoxesRadioGroupsAndSelects() {
        #expect(message(element(1, "input", ["type": .string("checkbox"), "required": .bool(true)])) == "Check this box to continue.")
        let unpicked = element(
            100, "form", [:],
            [
                element(1, "input", ["type": .string("radio"), "name": .string("size"), "required": .bool(true)]),
                element(2, "input", ["type": .string("radio"), "name": .string("size")]),
            ])
        #expect(Forms.firstInvalid(in: unpicked)?.message == "Select one of these options.")
        unpicked.children[1].setOwnAttribute("checked", .bool(true))
        #expect(Forms.firstInvalid(in: unpicked) == nil)
        let select = element(
            1, "select", ["required": .bool(true), "multiple": .bool(true)], [element(2, "option", ["value": .string("a")])])
        #expect(message(select) == "Fill out this field.")
        select.children[0].setOwnAttribute("selected", .bool(true))
        #expect(message(select) == nil)
    }

    @Test func skipsReadOnlyAndDisabledControls() {
        #expect(message(element(1, "input", ["required": .bool(true), "readonly": .bool(true)])) == nil)
        #expect(message(element(1, "input", ["required": .bool(true), "disabled": .bool(true)])) == nil)
        let fieldset = element(
            2, "fieldset", ["disabled": .bool(true)],
            [
                element(3, "legend", [:], [element(4, "input", ["name": .string("kept"), "value": .string("a")])]),
                element(5, "input", ["name": .string("city"), "required": .bool(true)]),
            ])
        let form = element(100, "form", [:], [fieldset])
        #expect(Forms.firstInvalid(in: form) == nil)
        #expect(Forms.data(of: form) == ["kept": .string("a")])
        fieldset.setOwnAttribute("disabled", .bool(false))
        #expect(Forms.firstInvalid(in: form)?.control.id == 5)
    }

    @Test func collectsTheValuesOfNamedControls() {
        let form = element(
            100, "form", [:],
            [
                element(1, "input", ["name": .string("name"), "value": .string("Ada")]),
                element(2, "input", ["name": .string("count"), "type": .string("number"), "value": .number(3)]),
                element(3, "input", ["name": .string("price"), "type": .string("number"), "value": .number(12.5)]),
                element(4, "input", ["name": .string("news"), "type": .string("checkbox"), "checked": .bool(true)]),
                element(5, "input", ["name": .string("ads"), "type": .string("checkbox")]),
                element(6, "input", ["name": .string("tag"), "type": .string("checkbox"), "checked": .bool(true), "value": .string("a")]),
                element(7, "input", ["name": .string("tag"), "type": .string("checkbox"), "checked": .bool(true), "value": .string("b")]),
                element(
                    8, "select", ["name": .string("fruit")],
                    [
                        element(9, "option", ["value": .string("apple")]),
                        element(10, "option", ["value": .string("pear"), "selected": .bool(true)]),
                    ]),
                element(11, "input", ["value": .string("unnamed")]),
            ])
        #expect(
            Forms.data(of: form) == [
                "name": .string("Ada"), "count": .string("3"), "price": .string("12.5"), "news": .string("on"),
                "tag": .array([.string("a"), .string("b")]), "fruit": .string("pear"),
            ])
    }

    @Test func focusesTheFirstInvalidControlInsteadOfSubmitting() throws {
        let runtime = try recordingRuntime()
        let name = element(1, "input", ["required": .bool(true)])
        let code = element(2, "input", ["required": .bool(true)])
        let form = element(100, "form", [:], [name, code])
        Forms.submit(form, runtime)
        #expect(name.focusRequest.isFocused)
        #expect(!code.focusRequest.isFocused)
        #expect(recorded(runtime) == #"[[1,"invalid","Fill out this field."]]"#)
    }

    @Test func submitsWithoutValidatingWhenTheFormSaysNovalidate() throws {
        let runtime = try recordingRuntime()
        let form = element(
            100, "form", ["novalidate": .bool(true)], [element(1, "input", ["required": .bool(true), "name": .string("a")])])
        Forms.submit(form, runtime)
        #expect(recorded(runtime) == #"[[100,"submit",{"a":""}]]"#)
    }

    @Test func pressesSubmitAndResetButtons() throws {
        let runtime = try recordingRuntime()
        let submit = element(1, "button")
        let reset = element(2, "button", ["type": .string("reset")])
        let plain = element(3, "button", ["type": .string("button")])
        let form = element(100, "form", [:], [submit, reset, plain])
        Forms.press(plain, of: form, runtime)
        Forms.press(reset, of: form, runtime)
        Forms.press(submit, of: form, runtime)
        #expect(recorded(runtime) == #"[[100,"reset",null],[100,"submit",{}]]"#)
    }

    @Test func submitsImplicitlyAsHTMLDoes() throws {
        let one = element(100, "form", [:], [element(1, "input"), element(2, "input", ["type": .string("checkbox")])])
        #expect(Forms.implicitSubmission(of: one) == .submit)
        let two = element(100, "form", [:], [element(1, "input"), element(2, "input", ["type": .string("number")])])
        #expect(Forms.implicitSubmission(of: two) == nil)
        two.children.append(element(3, "div", [:], [element(4, "button", ["type": .string("submit")])]))
        #expect(Forms.implicitSubmission(of: two) == .press(4))
        two.children[2].children[0].setOwnAttribute("disabled", .bool(true))
        #expect(Forms.implicitSubmission(of: two) == nil)
        let runtime = try recordingRuntime()
        let prefilled = element(100, "form", [:], [element(1, "input", ["name": .string("q"), "value": .string("figs")])])
        Forms.submitImplicitly(prefilled, runtime)
        #expect(recorded(runtime) == #"[[100,"submit",{"q":"figs"}]]"#)
    }

    @Test func skipsTheDefaultActionOfACanceledEvent() throws {
        let runtime = try runtime(
            mountScript + """
                globalThis.events = [];
                globalThis.__svelteDispatch = (id, type, payload) => {
                  events.push([id, type, payload]);
                  return type !== "keypress";
                };

                """)
        #expect(runtime.dispatchCancelable(7, "click"))
        #expect(!runtime.dispatchCancelable(7, "keypress"))
        let name = element(1, "input", ["required": .bool(true)])
        Forms.submit(element(100, "form", [:], [name]), runtime)
        #expect(!name.focusRequest.isFocused)
        let form = element(
            100, "form", [:], [element(2, "input"), element(3, "input"), element(4, "button", ["type": .string("submit")])])
        Forms.submitImplicitly(form, runtime)
        #expect(
            recorded(runtime)
                == #"[[7,"click",null],[7,"keypress",null],[1,"invalid","Fill out this field."],[4,"click",null]]"#)
    }

    @Test func followsTheHTMLConstraintsInTheTableTheBundlesTestsShare() throws {
        let url = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
            .appending(path: "test/fixtures/validity.json")
        let cases = try JSONDecoder().decode(Array<ValidityCase>.self, from: Data(contentsOf: url))
        for entry in cases {
            let control = element(1, "input", entry.attributes)
            let isValid = Forms.firstInvalid(in: element(100, "form", [:], [control]), locale: english) == nil
            #expect(isValid == entry.valid, "\(entry.attributes)")
        }
    }

    @Test func activatesTheControlThatALabelNames() {
        #expect(FormLabel.activation(of: element(1, "input")) == .focus)
        #expect(FormLabel.activation(of: element(1, "input", ["type": .string("email")])) == .focus)
        #expect(FormLabel.activation(of: element(1, "input", ["type": .string("number")])) == .focus)
        #expect(FormLabel.activation(of: element(1, "textarea")) == .focus)
        #expect(FormLabel.activation(of: element(1, "input", ["readonly": .bool(true)])) == nil)
        #expect(FormLabel.activation(of: element(1, "input", ["type": .string("checkbox")])) == .toggle)
        #expect(FormLabel.activation(of: element(1, "input", ["type": .string("radio")])) == .check)
        #expect(FormLabel.activation(of: element(1, "input", ["type": .string("range")])) == nil)
        #expect(FormLabel.activation(of: element(1, "button")) == .click)
        #expect(FormLabel.activation(of: element(1, "output")) == nil)
    }

    @Test func picksTheSelectedOptionWhenTheSelectHasNoValue() {
        let options = [
            element(1, "option", ["value": .string("a"), "disabled": .bool(true)]),
            element(2, "option", ["value": .string("b")]),
            element(3, "option", ["value": .string("c")]),
        ]
        let select = element(100, "select", [:], options)
        #expect(Choices.selection(of: select) == .string("b"))
        options[2].setOwnAttribute("selected", .bool(true))
        #expect(Choices.selection(of: select) == .string("c"))
        select.setOwnAttribute("value", .string("a"))
        #expect(Choices.selection(of: select) == .string("a"))
        let multiple = element(101, "select", ["multiple": .bool(true)], options)
        #expect(Choices.selection(of: multiple) == .array([.string("c")]))
        #expect(Choices.isDisabled(options[0], in: select))
        #expect(Choices.isDisabled(value: .string("a"), in: select))
        #expect(!Choices.isDisabled(value: .string("b"), in: select))
        let group = element(4, "optgroup", ["disabled": .bool(true)], [element(5, "option")])
        #expect(Choices.isDisabled(group.children[0], in: element(102, "select", [:], [group])))
    }
}

private struct ValidityCase: Decodable {
    let attributes: [String: JSONValue]
    let valid: Bool
}
