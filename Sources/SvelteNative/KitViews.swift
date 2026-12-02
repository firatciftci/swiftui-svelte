#if canImport(UIKit)
    import SwiftUI
    import UIKit

    final class KitLabel: UILabel, KitElement {
        var node: Node
        var epoch = 0
        var cache = KitCache()

        init(node: Node) {
            self.node = node
            super.init(frame: .zero)
            numberOfLines = 0
        }

        required init?(coder _: NSCoder) { nil }

        func update() {
            let content: String
            if node.kind == .text {
                content = Whitespace.normal.collapsed(node.text)
            } else {
                var joined = ""
                for child in node.children { joined += child.text }
                content = Whitespace.normal.collapsed(joined)
            }
            let attributes = node.attributes
            let font = Kit.font(attributes["font"]?.string)
            let color = Kit.color(attributes["color"]?.string)
            let lines = attributes["lines"]?.integer ?? 0
            guard content != text || font != self.font || color != textColor || lines != numberOfLines else { return }
            text = content
            self.font = font
            textColor = color
            numberOfLines = lines
            Kit.invalidate(self)
        }

        func measure(_ width: CGFloat) -> CGSize {
            let size = sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude))
            return CGSize(width: min(size.width.rounded(.up), width), height: size.height.rounded(.up))
        }
    }

    final class KitSpacer: UIView, KitElement {
        var node: Node
        var epoch = 0
        var cache = KitCache()
        var isSpacer: Bool { true }

        init(node: Node) {
            self.node = node
            super.init(frame: .zero)
        }

        required init?(coder _: NSCoder) { nil }

        func update() {}

        func measure(_: CGFloat) -> CGSize { .zero }
    }

    final class KitSwitch: UISwitch, KitElement {
        var node: Node
        var epoch = 0
        var cache = KitCache()

        init(node: Node, runtime: SvelteRuntime) {
            self.node = node
            super.init(frame: .zero)
            addAction(
                UIAction { [weak self, weak runtime] _ in
                    guard let self, let runtime else { return }
                    runtime.edit(self.node, "checked", to: .bool(isOn), event: "change")
                }, for: .valueChanged)
        }

        required init?(coder _: NSCoder) { nil }

        func update() {
            let checked = node.attributes["checked"]?.isTrue ?? false
            if checked != isOn { setOn(checked, animated: false) }
        }

        func measure(_: CGFloat) -> CGSize { intrinsicContentSize }
    }

    final class KitSymbol: UIImageView, KitElement {
        private static let configuration = UIImage.SymbolConfiguration(textStyle: .body)
        private static var images: [String: UIImage] = [:]
        var node: Node
        var epoch = 0
        var cache = KitCache()
        private var name: String?

        init(node: Node) {
            self.node = node
            super.init(frame: .zero)
            tintColor = .label
        }

        required init?(coder _: NSCoder) { nil }

        func update() {
            let name = node.attributes["name"]?.string ?? ""
            guard name != self.name else { return }
            self.name = name
            if let cached = Self.images[name] {
                image = cached
            } else {
                image = UIImage(systemName: name, withConfiguration: Self.configuration)
                Self.images[name] = image
            }
            Kit.invalidate(self)
        }

        func measure(_: CGFloat) -> CGSize { intrinsicContentSize }
    }

    final class KitHosted: UIView, KitElement {
        var node: Node
        var epoch = 0
        var cache = KitCache()
        private let controller: UIHostingController<AnyView>

        init(node: Node, runtime: SvelteRuntime) {
            self.node = node
            controller = UIHostingController(rootView: AnyView(NodeView(node: node).environment(runtime)))
            controller.sizingOptions = .intrinsicContentSize
            super.init(frame: .zero)
            controller.view.backgroundColor = .clear
            addSubview(controller.view)
        }

        required init?(coder _: NSCoder) { nil }

        func update() {}

        func measure(_ width: CGFloat) -> CGSize {
            controller.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude))
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            controller.view.frame = bounds
        }
    }

    final class KitStack: UIView, KitElement {
        var node: Node
        var epoch = 0
        var cache = KitCache()
        private(set) var items: Array<any KitElement> = []
        private var byID: [Int: any KitElement] = [:]
        private let runtime: SvelteRuntime
        private let axis: NSLayoutConstraint.Axis
        private var spacing: CGFloat = 8
        private var padding: CGFloat = 0
        private var alignment: String?
        private var proposal: CGFloat?

        init(node: Node, runtime: SvelteRuntime, axis: NSLayoutConstraint.Axis) {
            self.node = node
            self.runtime = runtime
            self.axis = axis
            super.init(frame: .zero)
        }

        required init?(coder _: NSCoder) { nil }

        func rekey(_ children: Array<Node>) {
            byID = [:]
            for (item, child) in zip(items, children) { byID[child.id] = item }
        }

        func update() {
            let attributes = node.attributes
            spacing = attributes["spacing"]?.number.map { CGFloat($0) } ?? 8
            padding = Styles.padding(attributes["padding"])
            alignment = attributes["alignment"]?.string
            let children = node.renderedChildren
            var next: Array<any KitElement> = []
            next.reserveCapacity(children.count)
            var kept: [Int: any KitElement] = [:]
            for child in children {
                let element: any KitElement
                if let existing = byID[child.id] {
                    element = existing
                } else {
                    element = Kit.make(child, runtime)
                    addSubview(element)
                }
                kept[child.id] = element
                next.append(element)
            }
            for (id, element) in byID where kept[id] == nil { element.removeFromSuperview() }
            items = next
            byID = kept
            Kit.invalidate(self)
        }

        func measure(_ width: CGFloat) -> CGSize {
            proposal = width
            let inner = max(width - padding * 2, 0)
            let gaps = spacing * CGFloat(max(items.count - 1, 0))
            var main: CGFloat = 0
            var cross: CGFloat = 0
            var hasSpacer = false
            if axis == .vertical {
                for item in items { main += item.fit(inner).height }
                return CGSize(width: width, height: main + gaps + padding * 2)
            }
            var remaining = inner - gaps
            for item in items {
                hasSpacer = hasSpacer || item.isSpacer
                let size = item.fit(max(remaining, 0))
                main += size.width
                remaining -= size.width
                cross = max(cross, size.height)
            }
            let width = hasSpacer ? inner : main + gaps
            return CGSize(width: width + padding * 2, height: cross + padding * 2)
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            let inner = CGRect(origin: .zero, size: bounds.size).insetBy(dx: padding, dy: padding)
            if axis == .vertical {
                var y = inner.minY
                for item in items {
                    let size = item.fit(inner.width)
                    let x =
                        switch alignment {
                        case "leading": inner.minX
                        case "trailing": inner.maxX - size.width
                        default: inner.midX - size.width / 2
                        }
                    place(item, CGRect(x: x, y: y, width: size.width, height: size.height))
                    y += size.height + spacing
                }
                return
            }
            let gaps = spacing * CGFloat(max(items.count - 1, 0))
            var remaining = max((proposal ?? bounds.width) - padding * 2, 0) - gaps
            var used = gaps
            var sizes: Array<CGSize> = []
            var spacers = 0
            for item in items {
                let size = item.fit(max(remaining, 0))
                sizes.append(size)
                remaining -= size.width
                used += size.width
                if item.isSpacer { spacers += 1 }
            }
            let share = spacers > 0 ? max(inner.width - used, 0) / CGFloat(spacers) : 0
            var x = inner.minX
            for (item, size) in zip(items, sizes) {
                let width = item.isSpacer ? share : size.width
                let y =
                    switch alignment {
                    case "top": inner.minY
                    case "bottom": inner.maxY - size.height
                    default: inner.midY - size.height / 2
                    }
                place(item, CGRect(x: x, y: y, width: width, height: size.height))
                x += width + spacing
            }
        }

        private func place(_ item: any KitElement, _ frame: CGRect) {
            if item.frame != frame { item.frame = frame }
        }
    }
#endif
