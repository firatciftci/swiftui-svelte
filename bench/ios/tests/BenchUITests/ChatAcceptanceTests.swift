import XCTest

final class ChatAcceptanceTests: BenchTestCase {
    func testChat1ListsTheConversations() {
        expectLabel("chat.thread.0", "Mina Park")
        expectLabel("chat.thread.1", "Jonah Pike")
        expectLabel("chat.thread.2", "Study group")
    }

    func testChat2ShowsTheTranscript() {
        tap("chat.thread.0")
        expectLabel("chat.message.0", "Are we still on for today?")
        expectLabel("chat.message.3", "Will do.")
        expectAbsent("chat.message.4")
    }

    func testChat3KeepsSendDisabledForWhitespace() {
        tap("chat.thread.0")
        type("   ", into: "chat.input")
        expectEnabled("chat.send", false)
    }

    func testChat4SendsTheTrimmedText() {
        tap("chat.thread.0")
        type("  Be there at 3.  ", into: "chat.input")
        tap("chat.send")
        expectValue("chat.input", "")
        expectLabel("chat.message.4", "Be there at 3.")
        expectLabel("chat.message.5", "Sounds good.")
    }

    func testChat5KeepsMessagesPerThread() {
        tap("chat.thread.0")
        type("Hello", into: "chat.input")
        tap("chat.send")
        tap("chat.back")
        tap("chat.thread.1")
        expectAbsent("chat.message.4")
        expectLabel("chat.message.3", "Will do.")
    }
}
