import XCTest

@testable import VourContentCore

final class PublicationTimeTests: XCTestCase {
  func testWIBRoundTripAndFractionalInput() throws {
    let utc = try XCTUnwrap(PublicationTime.parse("2026-12-31T17:05:00.127Z"))
    let draft = PublicationTime(date: utc)
    XCTAssertEqual(draft.clock, "00:05")
    XCTAssertEqual(PublicationTime.format(draft.selection, pattern: "d MMM yyyy"), "1 Jan 2027")
    XCTAssertEqual(draft.date, PublicationTime.parse("2026-12-31T17:05:00Z"))
    XCTAssertNil(PublicationTime.parse(""))
  }

  func testGridStartsMondayAndBrowsingDoesNotChangeSelection() throws {
    let leapDay = try XCTUnwrap(PublicationTime.parse("2024-02-29T11:22:00+07:00"))
    var draft = PublicationTime(date: leapDay)
    XCTAssertEqual(draft.days.count, 42)
    XCTAssertEqual(
      PublicationTime.calendar.component(.weekday, from: try XCTUnwrap(draft.days.first)), 2)
    XCTAssertTrue(draft.days.contains(draft.selection))
    draft.browse(10)
    XCTAssertEqual(PublicationTime.format(draft.month, pattern: "MMM yyyy"), "Dec 2024")
    draft.browse(1)
    XCTAssertEqual(PublicationTime.format(draft.month, pattern: "MMM yyyy"), "Jan 2025")
    XCTAssertEqual(draft.date, leapDay)
    draft.select(draft.days[0])
    XCTAssertEqual(draft.clock, "11:22")
    XCTAssertEqual(PublicationTime.format(draft.selection, pattern: "d MMM yyyy"), "30 Dec 2024")
  }

  func testTimeValidationAndMidnightRollover() throws {
    let now = try XCTUnwrap(PublicationTime.parse("2026-12-31T23:57:00+07:00"))
    var draft = PublicationTime(date: nil, now: now)
    XCTAssertEqual(draft.clock, "00:00")
    draft.shift(minutes: -15)
    XCTAssertEqual(draft.clock, "23:45")
    XCTAssertEqual(PublicationTime.format(draft.month, pattern: "MMM yyyy"), "Dec 2026")
    draft.shift(minutes: 15)
    XCTAssertEqual(PublicationTime.format(draft.month, pattern: "MMM yyyy"), "Jan 2027")
    for bad in ["24:00", "-1:30", "11:60", "2:2", "12:", ":00", "12:99", "09:24:22", ""] {
      draft.clock = bad
      XCTAssertNil(draft.date, bad)
    }
    draft.clock = "8:09"
    XCTAssertEqual(draft.date, PublicationTime.parse("2027-01-01T01:09:00Z"))
  }
}
