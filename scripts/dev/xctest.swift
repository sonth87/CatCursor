// The few things of XCTest that InputTests uses, for a Mac without Xcode: see test-swift.sh
import Foundation
open class XCTestCase { public required init() {} }
nonisolated(unsafe) var failures = 0
struct Unwrap: Error {}
func note(_ ok: Bool, _ m: String, _ l: UInt) { if !ok { failures += 1; print("FAILED line \(l): \(m)") } }
func XCTAssertTrue(_ v: Bool, _ m: String = "", line: UInt = #line) { note(v, m, line) }
func XCTAssertFalse(_ v: Bool, _ m: String = "", line: UInt = #line) { note(!v, m, line) }
func XCTAssertNil<T>(_ v: T?, _ m: String = "", line: UInt = #line) { note(v == nil, m, line) }
func XCTAssertNotNil<T>(_ v: T?, _ m: String = "", line: UInt = #line) { note(v != nil, m, line) }
func XCTAssertEqual<T: Equatable>(_ a: T, _ b: T, _ m: String = "", line: UInt = #line) { note(a == b, "\(a) != \(b) \(m)", line) }
func XCTAssertNotEqual<T: Equatable>(_ a: T, _ b: T, _ m: String = "", line: UInt = #line) { note(a != b, "\(a) \(m)", line) }
func XCTAssertEqual<T: FloatingPoint>(_ a: T, _ b: T, accuracy: T, _ m: String = "", line: UInt = #line) { note(abs(a - b) <= accuracy, "\(a) != \(b) \(m)", line) }
func XCTUnwrap<T>(_ v: T?, line: UInt = #line) throws -> T { guard let v else { note(false, "nil", line); throw Unwrap() }; return v }
