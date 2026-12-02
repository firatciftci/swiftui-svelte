import SwiftUI

#if canImport(UIKit)
    import UIKit

    enum Kit {
        static let isEnabled = ProcessInfo.processInfo.environment["SVELTE_NATIVE_RENDERER"] == "hybrid"

        private static let allowed: [String: Set<String>] = [
            "txt": ["font", "color", "lines"],
            "vstack": ["alignment", "spacing", "padding"],
            "hstack": ["alignment", "spacing", "padding"],
            "spacer": ["minlength"],
            "toggle": ["checked", "listens"],
            "sfsymbol": ["name"],
        ]

        static func list(_ node: Node) -> (any View)? {
            guard isEnabled, node.attributes.isEmpty else { return nil }
            return KitListView(node: node)
        }

        static func scroll(_ node: Node) -> (any View)? {
            guard isEnabled, node.attributes.isEmpty else { return nil }
            return KitScrollView(node: node)
        }

        static func isNative(_ node: Node) -> Bool {
            switch node.kind {
            case .text: return true
            case .fragment: return false
            case .element:
                guard let keys = allowed[node.name], node.attributes.keys.allSatisfy(keys.contains) else { return false }
                switch node.name {
                case "txt": return node.children.allSatisfy { $0.kind == .text }
                case "toggle": return node.renderedChildren.isEmpty
                default: return true
                }
            }
        }

        static func make(_ node: Node, _ runtime: SvelteRuntime) -> any KitElement {
            let element: any KitElement =
                switch isNative(node) ? (node.kind == .text ? "txt" : node.name) : "" {
                case "vstack": KitStack(node: node, runtime: runtime, axis: .vertical)
                case "hstack": KitStack(node: node, runtime: runtime, axis: .horizontal)
                case "spacer": KitSpacer(node: node)
                case "toggle": KitSwitch(node: node, runtime: runtime)
                case "sfsymbol": KitSymbol(node: node)
                case "txt": KitLabel(node: node)
                default: KitHosted(node: node, runtime: runtime)
                }
            KitUpdates.observe(element)
            return element
        }

        static func rebind(_ element: any KitElement, to node: Node) -> Bool {
            if element.node === node { return true }
            guard element.node.kind == node.kind, element.node.name == node.name, isNative(node) == isNative(element.node)
            else { return false }
            if let stack = element as? KitStack {
                let children = node.renderedChildren
                guard children.count == stack.items.count else { return false }
                for (item, child) in zip(stack.items, children) where !rebind(item, to: child) { return false }
                stack.rekey(children)
            } else if element is KitHosted {
                return false
            }
            element.node = node
            element.epoch += 1
            KitUpdates.observe(element)
            return true
        }

        static func invalidate(_ view: UIView) {
            var current: UIView? = view
            while let next = current {
                if let host = next as? KitHost {
                    host.contentChanged()
                    return
                }
                if let element = next as? any KitElement {
                    element.cache = KitCache()
                    element.setNeedsLayout()
                }
                current = next.superview
            }
        }

        private static var fonts: [String: UIFont] = [:]
        private static var colors: [String: UIColor] = [:]

        static func font(_ name: String?) -> UIFont {
            let key = name ?? "body"
            if let font = fonts[key] { return font }
            let font = UIFont.preferredFont(forTextStyle: (TextStyle(rawValue: key) ?? .body).uiStyle)
            fonts[key] = font
            return font
        }

        static func color(_ name: String?) -> UIColor {
            guard let name else { return .label }
            if let color = colors[name] { return color }
            let color =
                switch name {
                case "primary": UIColor.label
                case "secondary": UIColor.secondaryLabel
                default: Palette.color(name).map { UIColor($0) } ?? .label
                }
            colors[name] = color
            return color
        }
    }

    @MainActor
    protocol KitElement: UIView {
        var node: Node { get set }
        var epoch: Int { get set }
        var cache: KitCache { get set }
        var isSpacer: Bool { get }
        func update()
        func measure(_ width: CGFloat) -> CGSize
    }

    extension KitElement {
        var isSpacer: Bool { false }

        func fit(_ width: CGFloat) -> CGSize {
            if let size = cache.size(for: width) { return size }
            let size = measure(width)
            cache.store(size, for: width)
            return size
        }
    }

    struct KitCache {
        private var recent: (width: CGFloat, size: CGSize)?
        private var older: (width: CGFloat, size: CGSize)?

        func size(for width: CGFloat) -> CGSize? {
            if let recent, recent.width == width { return recent.size }
            if let older, older.width == width { return older.size }
            return nil
        }

        mutating func store(_ size: CGSize, for width: CGFloat) {
            older = recent
            recent = (width, size)
        }
    }

    @MainActor
    protocol KitHost: UIView {
        func contentChanged()
    }

    nonisolated final class KitToken: @unchecked Sendable {
        weak var element: (any KitElement)?
        let epoch: Int

        @MainActor init(_ element: any KitElement) {
            self.element = element
            epoch = element.epoch
        }

        func fire() {
            MainActor.assumeIsolated { KitUpdates.enqueue(self) }
        }
    }

    enum KitUpdates {
        private static var pending: Array<KitToken> = []
        private static var observer: CFRunLoopObserver?

        static func observe(_ element: any KitElement) {
            let token = KitToken(element)
            withObservationTracking {
                element.update()
            } onChange: {
                token.fire()
            }
        }

        static func enqueue(_ token: KitToken) {
            pending.append(token)
            guard observer == nil else { return }
            let created = CFRunLoopObserverCreateWithHandler(nil, CFRunLoopActivity.beforeWaiting.rawValue, true, 1_999_000) { _, _ in
                MainActor.assumeIsolated { flush() }
            }
            CFRunLoopAddObserver(CFRunLoopGetMain(), created, .commonModes)
            observer = created
        }

        private static func flush() {
            while !pending.isEmpty {
                let tokens = pending
                pending.removeAll(keepingCapacity: true)
                for token in tokens {
                    guard let element = token.element, element.epoch == token.epoch else { continue }
                    observe(element)
                }
            }
        }
    }

    private struct KitListView: UIViewRepresentable {
        let node: Node
        @Environment(SvelteRuntime.self) private var runtime

        func makeUIView(context _: Context) -> KitList { KitList(node: node, runtime: runtime) }

        func updateUIView(_: KitList, context _: Context) {}
    }

    private struct KitScrollView: UIViewRepresentable {
        let node: Node
        @Environment(SvelteRuntime.self) private var runtime

        func makeUIView(context _: Context) -> KitScroll { KitScroll(node: node, runtime: runtime) }

        func updateUIView(_: KitScroll, context _: Context) {}
    }

    final class KitScroll: UIScrollView, KitHost {
        private let stack: KitStack

        init(node: Node, runtime: SvelteRuntime) {
            stack = KitStack(node: node, runtime: runtime, axis: .vertical)
            super.init(frame: .zero)
            alwaysBounceVertical = true
            addSubview(stack)
            KitUpdates.observe(stack)
        }

        required init?(coder _: NSCoder) { nil }

        func contentChanged() { setNeedsLayout() }

        override func layoutSubviews() {
            super.layoutSubviews()
            let size = stack.fit(bounds.width)
            let frame = CGRect(x: (bounds.width - size.width) / 2, y: 0, width: size.width, height: size.height)
            if stack.frame != frame { stack.frame = frame }
            if contentSize != size { contentSize = CGSize(width: bounds.width, height: size.height) }
        }
    }

    final class KitCell: UICollectionViewListCell, KitHost {
        private static let insets = UIEdgeInsets(top: 11, left: 20, bottom: 11, right: 20)
        private var content: (any KitElement)?

        func show(_ node: Node, _ runtime: SvelteRuntime) {
            if let content, Kit.rebind(content, to: node) { return }
            content?.removeFromSuperview()
            let made = Kit.make(node, runtime)
            contentView.addSubview(made)
            content = made
            setNeedsLayout()
        }

        func contentChanged() {
            setNeedsLayout()
            invalidateIntrinsicContentSize()
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            guard let content else { return }
            let frame = contentView.bounds.inset(by: Self.insets)
            content.frame = CGRect(origin: frame.origin, size: CGSize(width: frame.width, height: content.fit(frame.width).height))
            content.center.y = contentView.bounds.midY
        }

        override func preferredLayoutAttributesFitting(
            _ attributes: UICollectionViewLayoutAttributes
        )
            -> UICollectionViewLayoutAttributes
        {
            guard let content, let fitted = attributes.copy() as? UICollectionViewLayoutAttributes else { return attributes }
            let width = attributes.size.width - Self.insets.left - Self.insets.right
            fitted.size.height = max(44, (content.fit(width).height + Self.insets.top + Self.insets.bottom).rounded(.up))
            return fitted
        }
    }

    final class KitList: UIView, UICollectionViewDataSource, KitElement {
        var node: Node
        var epoch = 0
        var cache = KitCache()
        private let runtime: SvelteRuntime
        private var rows: Array<Node> = []
        private let collection: UICollectionView

        init(node: Node, runtime: SvelteRuntime) {
            self.node = node
            self.runtime = runtime
            collection = UICollectionView(
                frame: .zero,
                collectionViewLayout: UICollectionViewCompositionalLayout.list(using: .init(appearance: .insetGrouped)))
            super.init(frame: .zero)
            collection.register(KitCell.self, forCellWithReuseIdentifier: "kit")
            collection.register(UICollectionViewListCell.self, forCellWithReuseIdentifier: "hosted")
            collection.dataSource = self
            collection.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            addSubview(collection)
            KitUpdates.observe(self)
        }

        required init?(coder _: NSCoder) { nil }

        func measure(_ width: CGFloat) -> CGSize { CGSize(width: width, height: bounds.height) }

        func update() {
            let next = node.renderedChildren
            let old = rows.map(\.id)
            let new = next.map(\.id)
            rows = next
            guard old != new else { return }
            guard collection.window != nil else {
                collection.reloadData()
                return
            }
            UIView.performWithoutAnimation {
                if new.starts(with: old) {
                    collection.insertItems(at: (old.count..<new.count).map { IndexPath(item: $0, section: 0) })
                } else if old.starts(with: new) {
                    collection.deleteItems(at: (new.count..<old.count).map { IndexPath(item: $0, section: 0) })
                } else {
                    collection.reloadData()
                }
            }
        }

        func collectionView(_: UICollectionView, numberOfItemsInSection _: Int) -> Int { rows.count }

        func collectionView(_ view: UICollectionView, cellForItemAt path: IndexPath) -> UICollectionViewCell {
            let row = rows[path.item]
            if Kit.isNative(row), let cell = view.dequeueReusableCell(withReuseIdentifier: "kit", for: path) as? KitCell {
                cell.show(row, runtime)
                return cell
            }
            let cell = view.dequeueReusableCell(withReuseIdentifier: "hosted", for: path)
            let runtime = runtime
            cell.contentConfiguration = UIHostingConfiguration { NodeView(node: row).environment(runtime) }
            return cell
        }
    }
#else
    enum Kit {
        static func list(_: Node) -> (any View)? { nil }
        static func scroll(_: Node) -> (any View)? { nil }
    }
#endif
