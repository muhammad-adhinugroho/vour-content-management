import SwiftUI
import VourContentCore

struct HomeView: View {
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var filter = "all"
  private let metrics = [
    ("videos", "Videos"), ("carousels", "Carousels"), ("topicsQueued", "Queued topics"),
    ("customStyles", "Custom styles"),
  ]

  var body: some View {
    DeskPage(title: "Production desk", session: session) {
      HStack(spacing: 12) {
        Button("New video", systemImage: "plus") { desk.module = .edits }.actionButton()
        Button("New carousel") { desk.module = .carousels }
        Button("Learn style") { desk.module = .reverse }
        Spacer()
        Button("Refresh", systemImage: "arrow.clockwise") { load() }
      }
      HStack {
        ForEach(metrics, id: \.0) { item in
          VStack(alignment: .leading, spacing: 4) {
            Text("\(session.data["counts"][item.0].int)").font(.largeTitle).monospacedDigit()
            Text(item.1).foregroundStyle(.secondary)
          }.frame(maxWidth: .infinity, alignment: .leading)
        }
      }.insetPanel()
      HStack {
        Text("Production stock").font(.title2.weight(.medium))
        Spacer()
        Chips(["all", "scheduled"], selection: $filter)
      }
      let rows = session.data[filter == "all" ? "stock" : "scheduled"].array
      if rows.isEmpty && session.busy == nil {
        Text(
          filter == "all"
            ? "Create a video or carousel to schedule it here."
            : "Select All and schedule a project to see it here."
        )
        .foregroundStyle(.secondary)
      }
      LazyVStack(spacing: 14) {
        ForEach(rows, id: \.rowID) { row in
          Divider()
          StockRow(row: row) { date in
            session.run("Saving schedule") {
              let path = row.text("kind") == "video" ? "edits" : "carousels"
              _ = try await desk.api.patch(
                "/api/\(path)/\(row.rowID)",
                ["dueAt": .string(date.ISO8601Format()), "status": "scheduled"])
              session.data = try await desk.api.get("/api/studio/home")
            }
          }
        }
      }
    }.onAppear { load() }
  }

  private func load() {
    session.run { session.data = try await desk.api.get("/api/studio/home") }
  }
}

private struct StockRow: View {
  @Environment(Workstation.self) private var desk
  let row: JSON
  let schedule: (Date) -> Void
  @State private var date = Date()
  private var video: Bool { row.text("kind") == "video" }

  var body: some View {
    HStack(spacing: 14) {
      Button {
        desk.open(row.rowID, video: video)
      } label: {
        HStack(spacing: 14) {
          Image(systemName: video ? "film" : "square.stack").frame(width: 22)
          VStack(alignment: .leading, spacing: 5) {
            Text(row.text("title")).font(.headline).lineLimit(2)
            Text(row.text("subtitle") + " · " + row.text("status")).foregroundStyle(.secondary)
          }
        }
      }.buttonStyle(.plain)
      Spacer()
      DatePicker("Publish", selection: $date, displayedComponents: [.date, .hourAndMinute])
        .environment(\.timeZone, TimeZone(identifier: "Asia/Jakarta")!)
        .labelsHidden().fixedSize()
      Text("WIB").font(.caption)
      Button("Schedule") { schedule(date) }
    }.onChange(of: row.text("dueAt"), initial: true) { _, value in
      let formatter = ISO8601DateFormatter()
      formatter.formatOptions.insert(.withFractionalSeconds)
      date = formatter.date(from: value) ?? ISO8601DateFormatter().date(from: value) ?? Date()
    }
  }
}
