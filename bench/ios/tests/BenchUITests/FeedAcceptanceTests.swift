import XCTest

final class FeedAcceptanceTests: BenchTestCase {
    func testFeed1ShowsTheFirstPage() {
        expectLabel("feed.post.0.author", "Ada Okafor")
        expectElement("feed.post.19.author")
        expectAbsent("feed.post.20.open")
    }

    func testFeed2LoadsTheRestOfThePosts() {
        tap("feed.more")
        expectLabel("feed.post.39.author", "Hana Sato")
        expectAbsent("feed.more")
    }

    func testFeed3TogglesALike() {
        expectLabel("feed.post.1.likes", "7")
        tap("feed.post.1.like")
        expectLabel("feed.post.1.likes", "8")
        tap("feed.post.1.like")
        expectLabel("feed.post.1.likes", "7")
    }

    func testFeed4OpensThePostDetail() {
        tap("feed.post.2.open")
        expectLabel("feed.detail.author", "Chen Wei")
        expectLabel("feed.detail.body", "Trying a new soup recipe tonight.")
        expectLabel("feed.detail.likes", "14")
        tap("feed.detail.close")
        expectElement("feed.post.0.author")
    }

    func testFeed5KeepsLikesWhenTheDetailCloses() {
        tap("feed.post.1.like")
        expectLabel("feed.post.1.likes", "8")
        tap("feed.post.1.open")
        expectLabel("feed.detail.likes", "8")
        tap("feed.detail.close")
        expectLabel("feed.post.1.likes", "8")
    }
}
