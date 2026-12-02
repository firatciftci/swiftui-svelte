import Foundation
import JavaScriptCore
import SQLite3

nonisolated final class IndexedDBStore {
    private let url: URL
    private var database: OpaquePointer?
    private var statements: [String: OpaquePointer] = [:]

    init(name: String, group: String? = nil) {
        url = Self.url(for: name, group: group)
    }

    deinit {
        close()
    }

    func close() {
        for statement in statements.values { sqlite3_finalize(statement) }
        statements = [:]
        sqlite3_close_v2(database)
        database = nil
    }

    static func url(for name: String, group: String? = nil) -> URL {
        let file =
            name.addingPercentEncoding(withAllowedCharacters: CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyz0123456789-_.")) ?? name
        return AppGroup.library(group).appending(path: "SvelteNative/IndexedDB", directoryHint: .isDirectory)
            .appending(path: "\(file).sqlite")
    }

    static func remove(_ name: String, group: String? = nil) {
        let url = url(for: name, group: group)
        for suffix in ["", "-wal", "-shm"] {
            try? FileManager.default.removeItem(at: URL(filePath: url.path(percentEncoded: false) + suffix))
        }
    }

    func run(_ sql: String, _ parameters: JSValue, in context: JSContext) throws -> JSValue {
        let statement = try prepare(sql)
        defer {
            sqlite3_reset(statement)
            sqlite3_clear_bindings(statement)
        }
        let count = Int(parameters.forProperty("length")?.toInt32() ?? 0)
        for index in 0..<count {
            guard let value = parameters.atIndex(index) else { continue }
            try check(bind(value, to: statement, at: Int32(index + 1)))
        }
        guard let rows = JSValue(newArrayIn: context) else { throw failure() }
        var row = 0
        while true {
            let status = sqlite3_step(statement)
            if status == SQLITE_DONE { return rows }
            guard status == SQLITE_ROW else { throw failure() }
            guard let columns = JSValue(newArrayIn: context) else { throw failure() }
            for column in 0..<sqlite3_column_count(statement) {
                columns.setValue(value(of: statement, at: column, in: context), at: Int(column))
            }
            rows.setValue(columns, at: row)
            row += 1
        }
    }

    private func connection() throws -> OpaquePointer {
        if let database { return database }
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        var opened: OpaquePointer?
        let flags = SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_NOMUTEX
        guard sqlite3_open_v2(url.path(percentEncoded: false), &opened, flags, nil) == SQLITE_OK, let opened else {
            let message = opened.map { String(cString: sqlite3_errmsg($0)) } ?? "out of memory"
            sqlite3_close_v2(opened)
            throw IndexedDBError(message: "The IndexedDB storage couldn't be opened: \(message)")
        }
        sqlite3_busy_timeout(opened, 5000)
        sqlite3_exec(opened, "PRAGMA journal_mode = WAL", nil, nil, nil)
        database = opened
        return opened
    }

    private func prepare(_ sql: String) throws -> OpaquePointer {
        if let statement = statements[sql] { return statement }
        let database = try connection()
        var statement: OpaquePointer?
        guard sqlite3_prepare_v3(database, sql, -1, UInt32(SQLITE_PREPARE_PERSISTENT), &statement, nil) == SQLITE_OK,
            let statement
        else { throw failure() }
        statements[sql] = statement
        return statement
    }

    private func bind(_ value: JSValue, to statement: OpaquePointer, at index: Int32) -> Int32 {
        if value.isNull || value.isUndefined { return sqlite3_bind_null(statement, index) }
        if value.isNumber {
            let number = value.toDouble()
            if number.rounded() == number, abs(number) < 0x1p53 { return sqlite3_bind_int64(statement, index, Int64(number)) }
            return sqlite3_bind_double(statement, index, number)
        }
        if value.isString {
            let text = value.utf8String ?? ""
            return sqlite3_bind_text64(statement, index, text, sqlite3_uint64(text.utf8.count), transient, UInt8(SQLITE_UTF8))
        }
        return value.withBytes { buffer in
            sqlite3_bind_blob64(statement, index, buffer.baseAddress, sqlite3_uint64(buffer.count), transient)
        } ?? SQLITE_MISMATCH
    }

    private func value(of statement: OpaquePointer, at column: Int32, in context: JSContext) -> JSValue {
        switch sqlite3_column_type(statement, column) {
        case SQLITE_INTEGER:
            return JSValue(double: Double(sqlite3_column_int64(statement, column)), in: context)
        case SQLITE_FLOAT:
            return JSValue(double: sqlite3_column_double(statement, column), in: context)
        case SQLITE_TEXT:
            let text = UnsafeRawBufferPointer(
                start: sqlite3_column_text(statement, column), count: Int(sqlite3_column_bytes(statement, column)))
            return JSValue(object: String(bytes: text, encoding: .utf8) ?? "", in: context)
        case SQLITE_BLOB:
            let count = Int(sqlite3_column_bytes(statement, column))
            let base = sqlite3_column_blob(statement, column)
            return context.bytes(count: count) { buffer in
                if let base { buffer.copyMemory(from: UnsafeRawBufferPointer(start: base, count: count)) }
            }
        default:
            return JSValue(nullIn: context)
        }
    }

    private func check(_ status: Int32) throws {
        guard status == SQLITE_OK else { throw failure() }
    }

    private func failure() -> IndexedDBError {
        IndexedDBError(message: database.map { String(cString: sqlite3_errmsg($0)) } ?? "The IndexedDB storage isn't open.")
    }
}

private nonisolated let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

nonisolated struct IndexedDBError: Error {
    let message: String
}
