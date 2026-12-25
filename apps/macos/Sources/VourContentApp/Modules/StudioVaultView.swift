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
  @State private var study = ""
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
      if section == "styles" && !study.isEmpty {
        Button("Open frame study") { NSWorkspace.shared.open(URL(fileURLWithPath: study)) }
      }
      if session.loading {
        LoadingGrid(library: true)
      } else if rows.isEmpty {
        Text(
          query.isEmpty
            ? "This collection is empty. Add files to the project assets folder."
            : "No matches. Try a different search.")
      }
      LazyVGrid(
        columns: [GridItem(.adaptive(minimum: 268), spacing: DeskUI.gap)], spacing: DeskUI.gap
      ) {
        ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
          if section == "styles" {
            VStack(alignment: .leading, spacing: DeskUI.compact) {
              Text(row.text("group")).foregroundStyle(.secondary)
              Text(row.text("title")).font(.headline)
              Text(row.text("desc")).lineLimit(4, reservesSpace: true).help(row.text("desc"))
              Spacer(minLength: 0)
              HStack {
                Button("Reveal in Finder") { reveal(row.text("skillDir")) }
                if !row.text("guide").isEmpty {
                  Button("Guide") {
                    NSWorkspace.shared.open(URL(fileURLWithPath: row.text("guide")))
                  }
                }
              }
              if !row["previews"].array.isEmpty {
                HStack {
                  ForEach(row["previews"].array, id: \.self) { item in
                    Button(item.string.contains("16x9") ? "Play 16:9" : "Play 9:16") {
                      preview = URL(fileURLWithPath: item.string)
                    }
                  }
                }
              }
            }.frame(maxWidth: .infinity, minHeight: 204, maxHeight: .infinity, alignment: .topLeading)
              .insetPanel()
          } else {
            asset(row)
          }
        }
      }
    }.quickLookPreview($preview).moduleLoad(session) {
      async let catalog = desk.api.get("/api/studio/styles")
      async let assets = desk.api.get("/api/studio/assets")
      let (library, files) = try await (catalog, assets)
      study = library.text("study")
      styles = library["styles"].array.sorted {
        $0.text("group") == "Featured" && $1.text("group") != "Featured"
      }
      session.data = files
    }
  }

  private func asset(_ row: JSON) -> some View {
    let folder = section == "models" ? "Models" : section == "cutouts" ? "Cutouts" : "Background"
    let url = EngineProcessManager.root.appending(path: "assets/\(folder)/\(row.text("name"))")
    return VStack(spacing: DeskUI.gap) {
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
                SkeletonBar(height: 140)
              }
            }
          }
        }.frame(maxWidth: .infinity).frame(height: 140)
      }.buttonStyle(.plain)
      Text(row.text("name")).lineLimit(1).truncationMode(.middle)
      HStack {
        Button("Quick Look") { preview = url }
        Button("Reveal in Finder") { reveal(url.path) }
      }.controlSize(.small)
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top).insetPanel()
  }
}
