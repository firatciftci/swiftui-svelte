import GameController

@MainActor
final class HardwareKeys {
    struct Modifiers: OptionSet {
        let rawValue: Int
        static let shift = Self(rawValue: 1)
        static let control = Self(rawValue: 2)
        static let alt = Self(rawValue: 4)
        static let meta = Self(rawValue: 8)
    }

    private struct Key {
        let code: String
        let key: String
        let shifted: String?

        init(_ code: String, _ key: String, _ shifted: String? = nil) {
            self.code = code
            self.key = key
            self.shifted = shifted
        }
    }

    private static let keys: [CFIndex: Key] = {
        var keys: [CFIndex: Key] = [:]
        for (offset, letter) in "abcdefghijklmnopqrstuvwxyz".enumerated() {
            keys[GCKeyCode.keyA.rawValue + offset] = Key("Key\(letter.uppercased())", String(letter), letter.uppercased())
        }
        for (offset, (digit, shifted)) in zip("1234567890", "!@#$%^&*()").enumerated() {
            keys[GCKeyCode.one.rawValue + offset] = Key("Digit\(digit)", String(digit), String(shifted))
        }
        for (offset, name) in (1...12).map({ "F\($0)" }).enumerated() {
            keys[GCKeyCode.F1.rawValue + offset] = Key(name, name)
        }
        let others: Array<(GCKeyCode, Key)> = [
            (.returnOrEnter, Key("Enter", "Enter")),
            (.escape, Key("Escape", "Escape")),
            (.deleteOrBackspace, Key("Backspace", "Backspace")),
            (.tab, Key("Tab", "Tab")),
            (.spacebar, Key("Space", " ")),
            (.hyphen, Key("Minus", "-", "_")),
            (.equalSign, Key("Equal", "=", "+")),
            (.openBracket, Key("BracketLeft", "[", "{")),
            (.closeBracket, Key("BracketRight", "]", "}")),
            (.backslash, Key("Backslash", "\\", "|")),
            (.semicolon, Key("Semicolon", ";", ":")),
            (.quote, Key("Quote", "'", "\"")),
            (.graveAccentAndTilde, Key("Backquote", "`", "~")),
            (.comma, Key("Comma", ",", "<")),
            (.period, Key("Period", ".", ">")),
            (.slash, Key("Slash", "/", "?")),
            (.capsLock, Key("CapsLock", "CapsLock")),
            (.insert, Key("Insert", "Insert")),
            (.home, Key("Home", "Home")),
            (.pageUp, Key("PageUp", "PageUp")),
            (.deleteForward, Key("Delete", "Delete")),
            (.end, Key("End", "End")),
            (.pageDown, Key("PageDown", "PageDown")),
            (.rightArrow, Key("ArrowRight", "ArrowRight")),
            (.leftArrow, Key("ArrowLeft", "ArrowLeft")),
            (.downArrow, Key("ArrowDown", "ArrowDown")),
            (.upArrow, Key("ArrowUp", "ArrowUp")),
            (.leftControl, Key("ControlLeft", "Control")),
            (.rightControl, Key("ControlRight", "Control")),
            (.leftShift, Key("ShiftLeft", "Shift")),
            (.rightShift, Key("ShiftRight", "Shift")),
            (.leftAlt, Key("AltLeft", "Alt")),
            (.rightAlt, Key("AltRight", "Alt")),
            (.leftGUI, Key("MetaLeft", "Meta")),
            (.rightGUI, Key("MetaRight", "Meta")),
        ]
        for (code, key) in others { keys[code.rawValue] = key }
        return keys
    }()

    private static let modifierKeys: Array<(Modifiers, Array<GCKeyCode>)> = [
        (.shift, [.leftShift, .rightShift]), (.control, [.leftControl, .rightControl]), (.alt, [.leftAlt, .rightAlt]),
        (.meta, [.leftGUI, .rightGUI]),
    ]

    private let receive: (GCKeyCode, Bool, Modifiers) -> Void
    private var observer: (any NSObjectProtocol)?

    init(receive: @escaping (GCKeyCode, Bool, Modifiers) -> Void) {
        self.receive = receive
        let center = NotificationCenter.default
        observer = center.addObserver(forName: .GCKeyboardDidConnect, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.attach(GCKeyboard.coalesced) }
        }
        attach(GCKeyboard.coalesced)
    }

    func stop() {
        if let observer { NotificationCenter.default.removeObserver(observer) }
        observer = nil
        GCKeyboard.coalesced?.keyboardInput?.keyChangedHandler = nil
    }

    private func attach(_ keyboard: GCKeyboard?) {
        keyboard?.handlerQueue = .main
        keyboard?.keyboardInput?.keyChangedHandler = { [weak self] input, _, code, isPressed in
            var modifiers: Modifiers = []
            for (modifier, codes) in Self.modifierKeys where codes.contains(where: { input.button(forKeyCode: $0)?.isPressed == true }) {
                modifiers.insert(modifier)
            }
            MainActor.assumeIsolated { self?.receive(code, isPressed, modifiers) }
        }
    }

    static func payload(_ code: GCKeyCode, isPressed: Bool, modifiers: Modifiers) -> JSONValue {
        let known = keys[code.rawValue]
        let key = modifiers.contains(.shift) ? known?.shifted ?? known?.key : known?.key
        return [
            "type": .string(isPressed ? "keydown" : "keyup"), "key": .string(key ?? "Unidentified"),
            "code": .string(known?.code ?? ""), "shiftKey": .bool(modifiers.contains(.shift)),
            "ctrlKey": .bool(modifiers.contains(.control)), "altKey": .bool(modifiers.contains(.alt)),
            "metaKey": .bool(modifiers.contains(.meta)),
        ]
    }
}
