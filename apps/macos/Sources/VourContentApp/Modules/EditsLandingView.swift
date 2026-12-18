import QuickLook
import SwiftUI
import UniformTypeIdentifiers
import VourContentCore

struct EditsLandingView: View {
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var mode = "footage"
  @State private var modelID = ""
  @State private var agent = "claude"
  @State private var style = "graphite"
  @State private var script = ""
  @State private var title = ""
  @State private var preview: URL?
  @State private var file: URL?
  @State private var targeted = false
  @State private var startAI = true
  @State private var styles = [JSON]()
  private var faceless: Bool { mode == "faceless" }

  var body: some View {
    DeskPage(title: "Video edits", session: session) {
      HStack {
        Chips(["footage", "faceless"], selection: $mode, labels: ["footage": "From my footage"])
          .onChange(of: mode) { _, _ in style = faceless ? "faceless-reel" : "graphite" }
        Spacer()
        Button("Try it on a sample") {
          session.run(.sample) {
            let edit = try await desk.api.post("/api/edits", ["sample": true])
            desk.open(edit.rowID, video: true)
          }
        }.working(session.busy == .sample, "Preparing sample").disabled(session.blocked)
      }
      VStack(alignment: .leading, spacing: DeskUI.gap) {
        TextField("Project title (optional)", text: $title)
        dropZone
        if faceless {
          TextField("Paste your script or describe the video", text: $script, axis: .vertical)
            .lineLimit(3...8)
        }
        AISelector(provider: $agent, modelID: $modelID, agentOnly: true)
        Text("Editing style").font(.headline)
        let names = Dictionary(
          styles.filter { !faceless || $0.text("slug") != "storyboard" }.map { item in
            (item.text("slug"), item.text("title"))
          },
          uniquingKeysWith: { first, _ in first })
        if session.loading {
          LoadingPlaceholder(label: "Loading editing styles") {
            VStack(alignment: .leading, spacing: DeskUI.gap) {
              ChipLayout {
                ForEach(0..<17, id: \.self) { index in
                  SkeletonBar(width: [98, 72, 120, 86][index % 4], height: DeskUI.controlHeight)
                }
              }
              HStack(spacing: DeskUI.gap) {
                VStack(alignment: .leading, spacing: DeskUI.compact) {
                  SkeletonBar()
                  SkeletonBar(width: 176)
                }
                SkeletonBar(width: 107, height: DeskUI.controlHeight)
              }
            }
          }
        } else {
          Chips(Array(Set(names.keys).union([style])).sorted(), selection: $style, labels: names)
        }
        if let selected = styles.first(where: { $0.text("slug") == style }) {
          HStack(spacing: DeskUI.gap) {
            Text(selected.text("desc")).foregroundStyle(.secondary).fixedSize(
              horizontal: false, vertical: true)
            Spacer()
            if let example = selected["previews"].array.first {
              Button("Play example") { preview = URL(fileURLWithPath: example.string) }
            }
          }.quickLookPreview($preview)
        }
        HStack {
          Toggle("Start AI edit on import", isOn: $startAI)
          Spacer()
          Button("Create edit") { create() }.actionButton()
            .working(session.busy == .importing, "Importing media").disabled(session.blocked)
            .disabled(
              file == nil
                && (!faceless || script.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty))
        }
      }.insetPanel().disabled(session.busy != nil)
      Text("Your edits").font(.title2.weight(.semibold))
      if session.loading {
        LoadingGrid()
      } else if session.data["edits"].array.isEmpty {
        Text("No edits yet. Import a take or try a sample.").foregroundStyle(.secondary)
      }
      LazyVGrid(
        columns: [GridItem(.adaptive(minimum: 240), spacing: DeskUI.gap)], spacing: DeskUI.gap
      ) {
        ForEach(session.data["edits"].array, id: \.rowID) { row in
          Button {
            desk.open(row.rowID, video: true)
          } label: {
            VStack(alignment: .leading, spacing: DeskUI.gap) {
              HStack {
                Label(row.text("styleSlug"), systemImage: "film")
                Spacer()
                Text(row.text("activeVersion"))
              }.foregroundStyle(.secondary)
              Text(row.text("title")).font(.headline).lineLimit(2, reservesSpace: true)
              Text("\(row.text("status")) · \(row["durationSec"].double, specifier: "%.1f") s")
                .monospacedDigit().foregroundStyle(.secondary)
            }.insetPanel()
          }.buttonStyle(VCMPressableButtonStyle())
        }
      }
    }.moduleLoad(session) {
      async let edits = desk.api.get("/api/edits")
      async let library = desk.api.get("/api/studio/styles")
      let result = try await (edits, library)
      session.data = result.0
      styles = result.1["styles"].array
    }
  }

  private var dropZone: some View {
    HStack {
      Button {
        if let url = pickFile([.movie, .audio]) { file = url }
      } label: {
        Label(
          file?.lastPathComponent
            ?? (faceless
              ? "Drop a voiceover or browse (optional)" : "Drop video or audio here, or browse"),
          systemImage: "square.and.arrow.down"
        )
        .frame(maxWidth: .infinity, minHeight: 80).contentShape(Rectangle())
      }.buttonStyle(.plain)
      if file != nil { Button("Remove") { file = nil }.padding(.trailing, DeskUI.gap) }
    }
    .overlay(
      DeskUI.control.stroke(
        .primary.opacity(targeted ? 1 : 0.25), style: StrokeStyle(dash: [5, 4])
      ).allowsHitTesting(false)
    )
    .dropDestination(for: URL.self) { urls, _ in
      guard let url = urls.first, url.isFileURL,
        let type = UTType(filenameExtension: url.pathExtension),
        type.conforms(to: .movie) || type.conforms(to: .audio)
      else { return false }
      file = url
      return true
    } isTargeted: { active in
      targeted = active
    }
  }

  private func create() {
    session.run(.importing) {
      let fields = [
        "agent": agent, "modelId": modelID, "title": title, "styleSlug": style, "mode": mode,
        "scriptText": faceless ? script : "", "startAi": String(startAI),
      ]
      let edit = try await desk.api.upload(
        "/api/edits", fields: fields, files: file.map { url in ["file": url] } ?? [:])
      desk.open(edit.rowID, video: true)
    }
  }
}
