import SwiftUI
import Testing

@testable import SvelteSwiftUI

@MainActor
struct TextRevealTests {
    private struct Ink {
        let columns: Array<Bool>
        let rows: Array<Bool>

        var right: Int { columns.lastIndex(of: true) ?? -1 }
        var bottom: Int { rows.lastIndex(of: true) ?? -1 }
        var isBlank: Bool { !columns.contains(true) }
    }

    private func txt(_ content: String, _ attributes: [String: JSONValue]) -> Node {
        let node = Node(id: 1, kind: .element, name: "txt", text: "")
        node.setOwnAttributes(attributes)
        node.children = [Node(id: 2, kind: .text, name: "", text: content)]
        return node
    }

    private func ink(_ node: Node, width: CGFloat = 400) throws -> Ink {
        let view = TextView(node: node)
            .font(.system(size: 20))
            .foregroundStyle(.black)
            .frame(width: width, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .background(.white)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 1
        let image = try #require(renderer.cgImage)
        var data = Array(repeating: UInt8(0), count: image.width * image.height * 4)
        let space = try #require(CGColorSpace(name: CGColorSpace.sRGB))
        let context = try #require(
            CGContext(
                data: &data, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: image.width * 4,
                space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        var columns = Array(repeating: false, count: image.width)
        var rows = Array(repeating: false, count: image.height)
        for y in 0..<image.height {
            for x in 0..<image.width where data[(y * image.width + x) * 4] < 128 {
                columns[x] = true
                rows[y] = true
            }
        }
        return Ink(columns: columns, rows: rows)
    }

    @Test func readsAProgressOrAProgressWithAUnit() {
        #expect(TextReveal(.number(0.25)) == TextReveal(progress: 0.25, unit: .character))
        #expect(TextReveal(.object(["progress": .number(0.5), "unit": .string("word")])) == TextReveal(progress: 0.5, unit: .word))
        #expect(TextReveal(.object(["progress": .number(1), "unit": .string("line")])) == TextReveal(progress: 1, unit: .line))
        #expect(TextReveal(.number(3))?.progress == 1)
        #expect(TextReveal(.number(-1))?.progress == 0)
    }

    @Test func rejectsARevealItCantDraw() {
        #expect(TextReveal(nil) == nil)
        #expect(TextReveal(.string("half")) == nil)
        #expect(TextReveal(.object(["unit": .string("word")])) == nil)
        #expect(TextReveal(.object(["progress": .number(0.5), "unit": .string("letter")])) == nil)
        #expect(TextReveal(.object(["progress": .number(0.5), "speed": .number(2)])) == nil)
    }

    @Test func marksEachWordWithTheSpaceAfterIt() {
        let marked = Styles.markingWords(AttributedString("Hi there, friend"))
        var words: Array<String> = []
        var indices: Array<Int?> = []
        for (index, range) in marked.runs[RevealWordKey.self] {
            words.append(String(marked[range].characters))
            indices.append(index)
        }
        #expect(words == ["Hi ", "there, ", "friend"])
        #expect(indices == [0, 1, 2])
    }

    @Test func animatesItsProgress() {
        var drawing = TextDrawing(reveal: TextReveal(progress: 0.2, unit: .character))
        #expect(drawing.animatableData == 0.2)
        drawing.animatableData = 0.7
        #expect(drawing.reveal?.progress == 0.7)
    }

    @Test func revealsTheCharactersUpToItsProgress() throws {
        let full = try ink(txt("WWWWWWWWWW", [:]))
        #expect(try ink(txt("WWWWWWWWWW", ["textreveal": .number(1)])).columns == full.columns)
        #expect(try ink(txt("WWWWWWWWWW", ["textreveal": .number(0)])).isBlank)
        let half = try ink(txt("WWWWWWWWWW", ["textreveal": .number(0.5)]))
        #expect(half.right > full.right * 4 / 10)
        #expect(half.right < full.right * 6 / 10)
    }

    @Test func revealsWholeWordsAndLines() throws {
        let words = try ink(txt("WWW WWW WWW WWW", ["textreveal": .object(["progress": .number(0.5), "unit": .string("word")])]))
        let two = try ink(txt("WWW WWW", [:]))
        #expect(abs(words.right - two.right) <= 1)
        let paragraph = "WWWW WWWW WWWW WWWW"
        let full = try ink(txt(paragraph, [:]), width: 80)
        let lines = try ink(txt(paragraph, ["textreveal": .object(["progress": .number(0.5), "unit": .string("line")])]), width: 80)
        #expect(full.bottom > 60)
        #expect(lines.bottom > full.bottom * 4 / 10)
        #expect(lines.bottom < full.bottom * 6 / 10)
        #expect(lines.right == full.right)
    }
}
