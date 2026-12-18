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
      HStack(spacing: DeskUI.gap) {
        Button("New video", systemImage: "plus") { desk.module = .edits }.actionButton()
        Button("New carousel") { desk.module = .carousels }
        Button("Learn style") { desk.module = .reverse }
        Spacer()
        Button("Refresh", systemImage: "arrow.clockwise") {
          session.run(.refresh) { try await load() }
        }
        .working(session.busy == .refresh, "Refreshing stock").disabled(session.blocked)
      }
      HStack {
        ForEach(metrics, id: \.0) { item in
          VStack(alignment: .leading, spacing: 4) {
            if session.loading {
              LoadingPlaceholder(label: "Loading " + item.1) {
                SkeletonBar(width: 44, height: 30)
              }
            } else {
              Text("\(session.data["counts"][item.0].int)").font(.largeTitle).monospacedDigit()
            }
            Text(item.1).foregroundStyle(.secondary)
          }.frame(maxWidth: .infinity, alignment: .leading)
        }
      }.insetPanel()
      HStack {
        Text("Production stock").font(.title2.weight(.semibold))
        Spacer()
        Chips(["all", "scheduled"], selection: $filter)
      }
      let rows = session.data[filter == "all" ? "stock" : "scheduled"].array
      if session.loading {
        LoadingRows(trailing: 258)
      } else if rows.isEmpty {
        Text(
          filter == "all"
            ? "Create a video or carousel to schedule it here."
            : "Select All and schedule a project to see it here."
        )
        .foregroundStyle(.secondary)
      }
      LazyVStack(spacing: 0) {
        ForEach(rows, id: \.rowID) { row in
          Divider()
          StockRow(row: row, session: session) { date in
            session.run(.schedule(row.rowID)) {
              let path = row.text("kind") == "video" ? "edits" : "carousels"
              _ = try await desk.api.patch(
                "/api/\(path)/\(row.rowID)",
                ["dueAt": .string(date.ISO8601Format()), "status": "scheduled"])
              session.data = try await desk.api.get("/api/studio/home")
            }
          }.padding(.vertical, DeskUI.gap)
        }
      }
    }.moduleLoad(session) { try await load() }
  }

  private func load() async throws {
    session.data = try await desk.api.get("/api/studio/home")
  }
}

private struct StockRow: View {
  @Environment(Workstation.self) private var desk
  let row: JSON
  let session: ModuleSession
  let schedule: (Date) -> Void
  private var video: Bool { row.text("kind") == "video" }

  var body: some View {
    HStack(spacing: DeskUI.gap) {
      Button {
        desk.open(row.rowID, video: video)
      } label: {
        HStack(spacing: DeskUI.gap) {
          Image(systemName: video ? "film" : "square.stack").frame(width: 22)
          VStack(alignment: .leading, spacing: 4) {
            Text(row.text("title")).font(.headline).lineLimit(2)
            Text(row.text("subtitle") + " · " + row.text("status")).foregroundStyle(.secondary)
          }
        }
      }.buttonStyle(.plain)
      Spacer()
      ScheduleField(dueAt: row.text("dueAt"), schedule: schedule)
        .working(session.busy == .schedule(row.rowID), "Saving schedule").disabled(session.blocked)
    }
  }
}
