import Foundation
import Testing

@testable import SvelteNative

struct NetworkClientTests {
    @Test func sendsCookiesOnlyAsTheCredentialsModeAllows() throws {
        let api = try #require(URL(string: "https://api.example.com/v1/me"))
        let other = try #require(URL(string: "https://other.example.com/v1/me"))
        let origin = NetworkClient.origin(of: try #require(URL(string: "https://API.example.com:443/app.js")))
        #expect(origin == "https://api.example.com:443")
        #expect(NetworkClient.origin(of: try #require(URL(string: "file:///app/app.js"))) == nil)
        #expect(NetworkClient.sendsCookies("same-origin", to: api, from: origin))
        #expect(!NetworkClient.sendsCookies("same-origin", to: other, from: origin))
        #expect(!NetworkClient.sendsCookies("same-origin", to: api, from: nil))
        #expect(!NetworkClient.sendsCookies("omit", to: api, from: origin))
        #expect(NetworkClient.sendsCookies("include", to: other, from: nil))
    }

    @Test func splitsTheSetCookieHeaderThatURLSessionJoins() {
        #expect(NetworkClient.setCookies("a=1") == ["a=1"])
        #expect(
            NetworkClient.setCookies("a=1; Expires=Wed, 21 Oct 2037 07:28:00 GMT, b=x=y; Path=/,c=3")
                == ["a=1; Expires=Wed, 21 Oct 2037 07:28:00 GMT", "b=x=y; Path=/", "c=3"])
        #expect(NetworkClient.setCookies("a=1; Expires=Wed, 21 Oct 2037 07:28:00 GMT") == ["a=1; Expires=Wed, 21 Oct 2037 07:28:00 GMT"])
    }

    @Test func waitsForResponsesUnlessTheRequestSetsATimeout() throws {
        func request(_ timeout: String) throws -> NetworkClient.FetchRequest {
            let json =
                #"{"url":"https://example.com","method":"GET","headers":[],"redirect":"follow","credentials":"omit","cache":"default","timeout":\#(timeout)}"#
            return try JSONDecoder().decode(NetworkClient.FetchRequest.self, from: Data(json.utf8))
        }
        let timed = try request("2500")
        #expect(NetworkClient.urlRequest(timed, to: try #require(URL(string: timed.url)), from: nil).timeoutInterval == .infinity)
        #expect(NetworkClient.idleTimeout(timed) == 2.5)
        #expect(NetworkClient.idleTimeout(try request("null")) == nil)
        #expect(NetworkClient.idleTimeout(try request("0")) == nil)
        #expect(NetworkClient.idleTimeout(try request("-5")) == nil)
    }

    @Test func sendsTheAppOriginOnRequestsThatChangeData() throws {
        func origin(_ method: String, _ headers: String = "[]") throws -> String? {
            let json =
                #"{"url":"https://example.com/api","method":"\#(method)","headers":\#(headers),"redirect":"follow","credentials":"omit","cache":"default","timeout":null}"#
            let request = try JSONDecoder().decode(NetworkClient.FetchRequest.self, from: Data(json.utf8))
            return NetworkClient.urlRequest(request, to: try #require(URL(string: request.url)), from: nil)
                .value(forHTTPHeaderField: "Origin")
        }
        #expect(NetworkClient.appOrigin == "sveltenative://\((Bundle.main.bundleIdentifier ?? "app").lowercased())")
        for method in ["POST", "PUT", "PATCH", "DELETE"] { #expect(try origin(method) == NetworkClient.appOrigin) }
        #expect(try origin("GET") == nil)
        #expect(try origin("HEAD") == nil)
        #expect(try origin("POST", #"[["origin","https://example.com"]]"#) == "https://example.com")
    }

    @Test func namesURLErrorsSoAppsCanTellOfflineFromOtherFailures() {
        func name(_ error: any Error) -> JSONValue? {
            guard case let .object(fields) = NetworkClient.failure(error) else { return nil }
            return fields["name"]
        }
        guard case let .object(refused) = NetworkClient.failure(URLError(.cannotConnectToHost)) else {
            Issue.record("The failure isn't an object")
            return
        }
        #expect(refused["name"] == "cannotConnectToHost")
        #expect(refused["code"] == .number(Double(URLError.cannotConnectToHost.rawValue)))
        #expect(name(URLError(.notConnectedToInternet)) == "notConnectedToInternet")
        #expect(name(URLError(.dnsLookupFailed)) == "dnsLookupFailed")
        #expect(name(URLError(.badURL)) == "unknown")
        #expect(name(CocoaError(.fileNoSuchFile)) == "unknown")
    }
}
