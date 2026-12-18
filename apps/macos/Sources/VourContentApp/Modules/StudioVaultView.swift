import QuickLook
import SwiftUI
import VourContentCore

struct StudioVaultView: View {
  @Environment(Workstation.self) private var desk
  @Environment(EngineProcessManager.self) private var manager
  @State private var session = ModuleSession()
  @State private var styles = [JSON]()
  @State private var section = "styles"
  @State private var preview: URL?
  @State private var query = ""
  private var rows: [JSON] {
    (section == "styles" ? styles : session.data[section].array).filter { row in
      query.isEmpty
        || (row.text("name") + row.text("title") + row.text("group"))
          .localizedCaseInsensitiveContains(query)
    }
  }

  var body: some View {
    DeskPage(title: "Studio", session: session) {
      HStack {
        Chips(
          ["styles", "cutouts", "models", "backgrounds"], selection: $section,
          labels: ["models": "3D models"])
        Spacer()
        TextField("Search library", text: $query).frame(width: 180)
      }
      if rows.isEmpty && session.busy == nil {
        Text(
          query.isEmpty
            ? "This collection is empty. Add files to the project assets folder."
            : "No matches. Try a different search.")
      }
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 245), spacing: 14)], spacing: 14) {
        ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
          if section == "styles" {
            VStack(alignment: .leading, spacing: 8) {
              Text(row.text("group")).foregroundStyle(.secondary)
              Text(row.text("title")).font(.headline)
              Text(row.text("desc")).lineLimit(4, reservesSpace: true).help(row.text("desc"))
              Button("Reveal in Finder") { reveal(row.text("skillDir")) }
            }.frame(maxWidth: .infinity, alignment: .leading).insetPanel()
          } else {
            asset(row)
          }
        }
      }
    }.quickLookPreview($preview).onAppear {
      session.run {
        styles = try await desk.api.get("/api/studio/styles")["styles"].array
        session.data = try await desk.api.get("/api/studio/assets")
      }
    }
  }

  private func asset(_ row: JSON) -> some View {
    let folder = section == "models" ? "Models" : section == "cutouts" ? "Cutouts" : "Background"
    let url = EngineProcessManager.root.appending(path: "assets/\(folder)/\(row.text("name"))")
    return VStack(spacing: 12) {
      Button {
        preview = url
      } label: {
        Group {
          if section == "models" {
            Image(systemName: "cube").font(.system(size: 52, weight: .thin))
          } else {
            AsyncImage(url: URL(string: row.text("path"), relativeTo: manager.baseURL)) { phase in
              if let image = phase.image {
                image.resizable().scaledToFit()
              } else if phase.error != nil {
                Image(systemName: "doc")
              } else {
                ProgressView()
              }
            }
          }
        }.frame(maxWidth: .infinity).frame(height: 140)
      }.buttonStyle(.plain)
      Text(row.text("name")).lineLimit(1).truncationMode(.middle)
      HStack {
        Button("Quick Look") { preview = url }
        Button("Reveal in Finder") { reveal(url.path) }
      }
    }.insetPanel()
  }
}
