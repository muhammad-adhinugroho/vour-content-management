import Foundation

/// All scheduling operations use Jakarta civil time, including the day boundary.
public struct PublicationTime: Sendable {
  public static let calendar: Calendar = {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Asia/Jakarta")!
    calendar.locale = Locale(identifier: "en_GB")
    calendar.firstWeekday = 2
    return calendar
  }()

  public private(set) var selection: Date
  public private(set) var month: Date
  public var clock: String

  public init(date: Date?, now: Date = .now) {
    let cal = Self.calendar
    // Start new schedules at the next quarter hour.
    let start =
      date ?? Date(timeIntervalSince1970: (floor(now.timeIntervalSince1970 / 900) + 1) * 900)
    selection = cal.startOfDay(for: start)
    month = cal.dateInterval(of: .month, for: start)!.start
    clock = Self.format(start, pattern: "HH:mm")
  }

  public static func parse(_ value: String) -> Date? {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions.insert(.withFractionalSeconds)
    return formatter.date(from: value) ?? ISO8601DateFormatter().date(from: value)
  }

  public static func format(_ date: Date, pattern: String) -> String {
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.calendar = calendar
    formatter.timeZone = calendar.timeZone
    formatter.dateFormat = pattern
    return formatter.string(from: date)
  }

  public var days: [Date] {
    let cal = Self.calendar
    let first = cal.dateInterval(of: .weekOfYear, for: month)!.start
    return (0..<42).compactMap { i in cal.date(byAdding: .day, value: i, to: first) }
  }

  public mutating func browse(_ offset: Int) {
    month = Self.calendar.date(byAdding: .month, value: offset, to: month) ?? month
  }

  public mutating func select(_ day: Date) {
    selection = Self.calendar.startOfDay(for: day)
    month = Self.calendar.dateInterval(of: .month, for: day)!.start
  }

  public var date: Date? {
    let fields = clock.split(separator: ":", omittingEmptySubsequences: false)
    guard fields.count == 2, (1...2).contains(fields[0].count), fields[1].count == 2,
      fields.allSatisfy({ field in field.allSatisfy { c in c.isASCII && c.isNumber } }),
      let hour = Int(fields[0]), hour < 24, let minute = Int(fields[1]), minute < 60
    else { return nil }
    return Self.calendar.date(bySettingHour: hour, minute: minute, second: 0, of: selection)
  }

  public mutating func shift(minutes: Int) {
    guard let date, let next = Self.calendar.date(byAdding: .minute, value: minutes, to: date)
    else { return }
    self = Self(date: next)
  }
}
