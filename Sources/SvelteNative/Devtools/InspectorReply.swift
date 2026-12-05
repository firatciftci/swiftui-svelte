#if DEBUG
    import Foundation

    struct InspectorError: Error, Equatable {
        let code: String
        let message: String

        static func notFound(_ message: String) -> Self { Self(code: "not_found", message: message) }
        static func ambiguous(_ message: String) -> Self { Self(code: "ambiguous", message: message) }
        static func disabled(_ message: String) -> Self { Self(code: "disabled", message: message) }
        static func inert(_ message: String) -> Self { Self(code: "inert", message: message) }
        static func covered(_ message: String) -> Self { Self(code: "covered", message: message) }
        static func offscreen(_ message: String) -> Self { Self(code: "offscreen", message: message) }
        static func unsupported(_ message: String) -> Self { Self(code: "unsupported", message: message) }
        static func invalid(_ message: String) -> Self { Self(code: "invalid", message: message) }
        static func failed(_ message: String) -> Self { Self(code: "failed", message: message) }
    }

    enum InspectorReply {
        static func encode(_ outcome: Result<JSONValue, InspectorError>) -> String {
            let envelope: JSONValue
            switch outcome {
            case let .success(result):
                envelope = ["ok": true, "result": result]
            case let .failure(error):
                envelope = ["ok": false, "error": ["code": .string(error.code), "message": .string(error.message)]]
            }
            guard let data = try? BridgeJSON.encoder().encode(envelope), let json = String(bytes: data, encoding: .utf8) else {
                return #"{"ok":false,"error":{"code":"failed","message":"The reply could not be encoded."}}"#
            }
            return json
        }
    }
#endif
