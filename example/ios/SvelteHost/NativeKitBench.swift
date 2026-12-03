import QuartzCore
import SwiftUI
import UIKit

struct NativeKitBench: UIViewControllerRepresentable {
    func makeUIViewController(context _: Context) -> UINavigationController {
        UINavigationController(rootViewController: KitBenchController())
    }

    func updateUIViewController(_: UINavigationController, context _: Context) {}
}

final class KitRowCell: UICollectionViewListCell {
    let toggle = UISwitch()

    override init(frame: CGRect) {
        super.init(frame: frame)
        accessories = [.customView(configuration: .init(customView: toggle, placement: .trailing()))]
    }

    required init?(coder _: NSCoder) { nil }
}

private struct KitRow {
    var label: String
    var done: Bool
}

final class KitBenchController: UIViewController {
    private var rows: [Int: KitRow] = [:]
    private var order: Array<Int> = []
    private var titles: Array<UILabel> = []
    private var nextID = 1
    private var pass = "cold"
    private var maxGap = 0.0
    private var lastTick: CFTimeInterval = 0
    private let status = UILabel()
    private let page = UIScrollView()
    private let entries = UIStackView()
    private lazy var list = UICollectionView(
        frame: .zero,
        collectionViewLayout: UICollectionViewCompositionalLayout.list(using: .init(appearance: .insetGrouped)))
    private lazy var source = makeSource()

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Benchmark"
        view.backgroundColor = .systemBackground
        status.font = .preferredFont(forTextStyle: .headline)
        entries.axis = .vertical
        entries.spacing = 12
        entries.alignment = .leading
        for child in [list, page] {
            child.frame = view.bounds
            child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            view.addSubview(child)
        }
        page.isHidden = true
        entries.translatesAutoresizingMaskIntoConstraints = false
        page.addSubview(entries)
        NSLayoutConstraint.activate([
            entries.topAnchor.constraint(equalTo: page.contentLayoutGuide.topAnchor, constant: 16),
            entries.bottomAnchor.constraint(equalTo: page.contentLayoutGuide.bottomAnchor, constant: -16),
            entries.leadingAnchor.constraint(equalTo: page.frameLayoutGuide.leadingAnchor, constant: 16),
            entries.trailingAnchor.constraint(equalTo: page.frameLayoutGuide.trailingAnchor, constant: -16),
        ])
        entries.addArrangedSubview(status)
        apply()
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        Task { await run() }
    }

    private func makeSource() -> UICollectionViewDiffableDataSource<Int, Int> {
        let header = UICollectionView.CellRegistration<UICollectionViewListCell, Int> { [weak self] cell, _, _ in
            var content = cell.defaultContentConfiguration()
            content.text = self?.status.text
            content.textProperties.font = .preferredFont(forTextStyle: .headline)
            cell.contentConfiguration = content
        }
        let row = UICollectionView.CellRegistration<KitRowCell, Int> { [weak self] cell, _, id in
            guard let item = self?.rows[id] else { return }
            var content = cell.defaultContentConfiguration()
            content.text = item.label
            cell.contentConfiguration = content
            cell.toggle.isOn = item.done
        }
        return UICollectionViewDiffableDataSource(collectionView: list) { view, path, id in
            id == 0
                ? view.dequeueConfiguredReusableCell(using: header, for: path, item: id)
                : view.dequeueConfiguredReusableCell(using: row, for: path, item: id)
        }
    }

    private func apply(reconfiguring changed: Array<Int> = []) {
        var snapshot = NSDiffableDataSourceSnapshot<Int, Int>()
        snapshot.appendSections([0])
        snapshot.appendItems([0] + order)
        snapshot.reconfigureItems(changed + [0])
        source.apply(snapshot, animatingDifferences: false)
    }

    private func makeRows(_ count: Int) -> Array<Int> {
        var created: Array<Int> = []
        for _ in 0..<count {
            rows[nextID] = KitRow(label: "Row \(nextID)", done: nextID.isMultiple(of: 3))
            created.append(nextID)
            nextID += 1
        }
        return created
    }

    private func entry(_ index: Int) -> UIView {
        let title = UILabel()
        title.text = "Entry \(index)"
        title.font = .preferredFont(forTextStyle: .headline)
        titles.append(title)
        let body = UILabel()
        body.text = "The meaning of entry \(index), with a few more words to wrap."
        body.textColor = .secondaryLabel
        body.numberOfLines = 0
        let caption = UILabel()
        caption.text = "Source \(index)"
        caption.font = .preferredFont(forTextStyle: .caption1)
        let source = UIStackView(arrangedSubviews: [UIImageView(image: UIImage(systemName: "book")), caption])
        source.spacing = 6
        let stack = UIStackView(arrangedSubviews: [title, body, source])
        stack.axis = .vertical
        stack.spacing = 4
        stack.alignment = .leading
        return stack
    }

    private func run() async {
        try? await Task.sleep(for: .seconds(1))
        for pass in ["cold", "warm"] {
            self.pass = pass
            await measure("create") { order = makeRows(1000) }
            await measureRows("update-all") {
                for id in order { rows[id]?.label += "!" }
                return order
            }
            await measureRows("update-one") {
                let id = order[order.count / 2]
                rows[id]?.label = "Changed"
                return [id]
            }
            await measureRows("toggle-all") {
                for id in order { rows[id]?.done.toggle() }
                return order
            }
            await measure("reverse") { order.reverse() }
            await measure("append-one") { order += makeRows(1) }
            await measure("clear") {
                order = []
                rows = [:]
            }
        }
        await measure("idle") {}
        list.isHidden = true
        page.isHidden = false
        try? await Task.sleep(for: .milliseconds(500))
        for pass in ["cold", "warm"] {
            self.pass = pass
            await measure("page-create") {
                for index in 0..<300 { entries.addArrangedSubview(entry(index)) }
            }
            await measure("page-update") {
                for title in titles { title.text = (title.text ?? "") + "!" }
            }
            await measure("page-clear") {
                for child in entries.arrangedSubviews.dropFirst() { child.removeFromSuperview() }
                titles = []
            }
        }
        status.text = "Done"
        print("KIT done")
    }

    private func measure(_ name: String, _ change: () -> Void) async {
        await measureRows(name) {
            change()
            return []
        }
    }

    private func measureRows(_ name: String, _ change: () -> Array<Int>) async {
        status.text = name
        apply()
        try? await Task.sleep(for: .milliseconds(400))
        maxGap = 0
        let counted = Counters.instructions
        let start = CACurrentMediaTime()
        let changed = change()
        if !list.isHidden { apply(reconfiguring: changed) }
        let elapsed = (CACurrentMediaTime() - start) * 1000
        try? await Task.sleep(for: .milliseconds(600))
        print(
            "KIT    \(name.padding(toLength: 12, withPad: " ", startingAt: 0)) pass=\(pass) change=\(String(format: "%.1f", elapsed))ms minstr=\(Counters.megainstructions(since: counted)) maxFrame=\(String(format: "%.1f", maxGap))ms"
        )
    }

    @objc private func tick(_ link: CADisplayLink) {
        if lastTick > 0 { maxGap = max(maxGap, (link.timestamp - lastTick) * 1000) }
        lastTick = link.timestamp
    }
}
