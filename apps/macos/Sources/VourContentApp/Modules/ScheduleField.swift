import SwiftUI
import VourContentCore

struct ScheduleField: View {
  let dueAt: String
  let schedule: (Date) -> Void
  @State private var presented = false
  @Environment(\.colorScheme) private var scheme
  private var theme: VCMTheme { scheme == .dark ? .dark : .light }

  var body: some View {
    let date = PublicationTime.parse(dueAt)
    Button {
      presented = true
    } label: {
      HStack(spacing: DeskUI.compact) {
        Image(systemName: "calendar")
        if let date {
          Text(PublicationTime.format(date, pattern: "d MMM yyyy  ·  HH:mm"))
        } else {
          Text("Set date & time")
        }
        Spacer(minLength: 0)
        Text("WIB").font(.caption.weight(.medium)).foregroundStyle(theme.muted)
        Image(systemName: "chevron.down").font(.caption2.weight(.semibold))
      }
      .font(.body.weight(.medium)).monospacedDigit().lineLimit(1)
      .padding(.horizontal, DeskUI.gap).frame(width: 258, height: DeskUI.controlHeight)
      .background(theme.card, in: DeskUI.control)
      .overlay(DeskUI.control.strokeBorder(presented ? theme.accent : theme.lineStrong))
      .contentShape(DeskUI.control)
    }.buttonStyle(VCMPressableButtonStyle())
      .deskPopover(isPresented: $presented) {
        SchedulePanel(date: date, cancel: { presented = false }) { selected in
          presented = false
          schedule(selected)
        }
      }
  }
}

struct SchedulePanel: View {
  @Environment(\.colorScheme) private var scheme
  @State private var draft: PublicationTime
  @State private var hovered: Date?
  let cancel: () -> Void
  let schedule: (Date) -> Void
  private var theme: VCMTheme { scheme == .dark ? .dark : .light }
  private let cal = PublicationTime.calendar
  private let weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]

  init(date: Date?, cancel: @escaping () -> Void, schedule: @escaping (Date) -> Void) {
    _draft = State(initialValue: PublicationTime(date: date))
    self.cancel = cancel
    self.schedule = schedule
  }

  var body: some View {
    VStack(spacing: DeskUI.gap) {
      HStack(spacing: DeskUI.compact) {
        Text(PublicationTime.format(draft.month, pattern: "MMMM yyyy")).font(.headline)
        Spacer()
        Button("Today") { draft.select(.now) }
        arrow("Previous month", "chevron.left") { draft.browse(-1) }
        arrow("Next month", "chevron.right") { draft.browse(1) }
      }
      Grid(horizontalSpacing: 4, verticalSpacing: 4) {
        GridRow {
          ForEach(weekdays, id: \.self) { day in
            Text(day).font(.caption.weight(.semibold)).foregroundStyle(theme.muted)
              .frame(height: 20)
          }
        }
        let days = draft.days
        ForEach(0..<6, id: \.self) { week in
          GridRow {
            ForEach(0..<7, id: \.self) { column in
              dayButton(days[week * 7 + column])
            }
          }
        }
      }
      Divider()
      HStack(spacing: DeskUI.compact) {
        Label("Time", systemImage: "clock").font(.body.weight(.medium))
        Text("WIB").font(.caption).foregroundStyle(theme.muted)
        Spacer()
        arrow("Subtract 15 minutes", "minus") { draft.shift(minutes: -15) }
          .disabled(draft.date == nil)
        TextField("HH:mm", text: $draft.clock).multilineTextAlignment(.center)
          .frame(width: 76).accessibilityLabel("Time in Jakarta, 24-hour format")
        arrow("Add 15 minutes", "plus") { draft.shift(minutes: 15) }
          .disabled(draft.date == nil)
      }
      if draft.date == nil {
        Text("Use 24-hour time from 00:00 to 23:59.").font(.callout).foregroundStyle(theme.muted)
      }
      HStack {
        Text(PublicationTime.format(draft.selection, pattern: "d MMM yyyy")).foregroundStyle(
          theme.muted)
        Spacer()
        Button("Cancel", action: cancel).keyboardShortcut(.cancelAction)
        Button("Schedule") { if let date = draft.date { schedule(date) } }
          .actionButton().keyboardShortcut(.defaultAction).disabled(draft.date == nil)
      }
    }
    .monospacedDigit().controlSize(.small).frame(width: 304).padding(DeskUI.panel)
  }

  private func arrow(_ title: String, _ symbol: String, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      Image(systemName: symbol).font(.callout.weight(.semibold)).frame(width: 12)
    }.accessibilityLabel(title).help(title)
  }

  private func dayButton(_ date: Date) -> some View {
    let selected = cal.isDate(date, inSameDayAs: draft.selection)
    let current = cal.isDate(date, equalTo: draft.month, toGranularity: .month)
    let today = cal.isDateInToday(date)
    return Button {
      draft.select(date)
    } label: {
      Text(verbatim: String(cal.component(.day, from: date)))
        .font(.body.weight(selected || today ? .semibold : .regular))
        .foregroundStyle(selected ? theme.onAccent : current ? theme.fg : theme.muted)
        .frame(width: 40, height: 32)
        .background(
          selected ? theme.accent : hovered == date ? theme.elevated : Color.clear,
          in: DeskUI.control
        )
        .overlay(DeskUI.control.strokeBorder(today && !selected ? theme.lineStrong : .clear))
        .contentShape(DeskUI.control)
    }.buttonStyle(VCMPressableButtonStyle())
      .onHover { inside in hovered = inside ? date : nil }
      .accessibilityLabel(PublicationTime.format(date, pattern: "EEEE, d MMMM yyyy"))
      .accessibilityAddTraits(selected ? .isSelected : [])
  }
}
