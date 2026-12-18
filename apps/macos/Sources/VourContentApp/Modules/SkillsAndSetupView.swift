import SwiftUI
import VourContentCore

struct SkillsAndSetupView: View {
  let setup: Bool
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var report = ""
  private var data: JSON { session.data }

  var body: some View {
    DeskPage(title: setup ? "Setup" : "Registered skills", session: session) {
      HStack {
        if setup {
          if session.loading {
            SkeletonBar(width: 120)
          } else {
            Text("\(data["installedSkillsCount"].int) installed skills").monospacedDigit()
          }
          Button("Relink Global Skills") {
            session.run(.relink) {
              report = try await desk.api.post("/api/studio/setup/relink").text("output")
              try await refresh()
            }
          }.working(session.busy == .relink, "Relinking skills")
        }
        Spacer()
        Button("Refresh", systemImage: "arrow.clockwise") {
          session.run(.refresh) { try await refresh() }
        }
        .working(session.busy == .refresh, "Refreshing")
      }.disabled(session.blocked)
      if !report.isEmpty { Text(report).font(.body.monospaced()).textSelection(.enabled) }
      if setup {
        diagnostics("Local toolchain", "tools")
        diagnostics("CLI agents", "agents")
      } else {
        if session.loading { LoadingRows(count: 7, trailing: 128) }
        LazyVStack(spacing: DeskUI.gap) {
          ForEach(Array(data["styles"].array.enumerated()), id: \.offset) { _, skill in
            HStack {
              VStack(alignment: .leading, spacing: 4) {
                Text(skill.text("title") + " · " + skill.text("group")).font(.headline)
                Text(skill.text("skillDir")).font(.callout.monospaced()).foregroundStyle(.secondary)
                  .textSelection(.enabled)
              }
              Spacer()
              Button("Reveal in Finder") { reveal(skill.text("skillDir")) }
            }
            Divider()
          }
        }
      }
    }.moduleLoad(session) { try await refresh() }
  }

  private func refresh() async throws {
    session.data = try await desk.api.get(setup ? "/api/studio/setup" : "/api/studio/styles")
  }

  private func diagnostics(_ title: String, _ key: String) -> some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      Text(title).font(.title2.weight(.semibold))
      if session.loading { LoadingRows(count: 4, compact: true, trailing: 190) }
      ForEach(Array(data[key].array.enumerated()), id: \.offset) { _, row in
        Divider()
        HStack {
          Label(
            row.text("name"),
            systemImage: row["ok"].bool ? "checkmark.circle" : "exclamationmark.triangle"
          )
          .frame(width: 220, alignment: .leading)
          Text(
            [row.text("detail"), row.text("mode"), row.text("binPath"), row.text("note")]
              .filter { value in !value.isEmpty }.joined(separator: " · ")
          )
          .foregroundStyle(.secondary).textSelection(.enabled)
        }
      }
    }.insetPanel()
  }
}
