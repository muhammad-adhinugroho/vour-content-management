import SwiftUI
import UniformTypeIdentifiers
import VourContentCore

struct EditsLandingView: View {
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var mode = "footage"
  @State private var agent = "claude"
  @State private var style = "graphite"
  @State private var script = ""
  @State private var title = ""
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
          session.run("Preparing sample") {
            let edit = try await desk.api.post("/api/edits", ["sample": true])
            desk.open(edit.rowID, video: true)
          }
        }
      }
      VStack(alignment: .leading, spacing: 14) {
        TextField("Project title (optional)", text: $title).textFieldStyle(.roundedBorder)
        dropZone
        if faceless {
          TextField("Paste your script or describe the video", text: $script, axis: .vertical)
            .lineLimit(3...8).textFieldStyle(.roundedBorder)
        }
        AgentChips(agent: $agent)
        Text("Editing style").font(.headline)
        let names = Dictionary(
          styles.map { item in (item.text("slug"), item.text("title")) },
          uniquingKeysWith: { first, _ in first })
        Chips(Array(Set(names.keys).union([style])).sorted(), selection: $style, labels: names)
        HStack {
          Toggle("Start AI edit on import", isOn: $startAI)
          Spacer()
          Button("Create edit") { create() }.actionButton()
            .disabled(
              file == nil
                && (!faceless || script.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty))
        }
      }.insetPanel()
      Text("Your edits").font(.title2)
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 240), spacing: 12)], spacing: 12) {
        ForEach(session.data["edits"].array, id: \.rowID) { row in
          Button {
            desk.open(row.rowID, video: true)
          } label: {
            VStack(alignment: .leading, spacing: 10) {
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
    }.onAppear {
      session.run {
        session.data = try await desk.api.get("/api/edits")
        styles = try await desk.api.get("/api/studio/styles")["styles"].array
      }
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
        .frame(maxWidth: .infinity, minHeight: 78).contentShape(Rectangle())
      }.buttonStyle(.plain)
      if file != nil { Button("Remove") { file = nil }.padding(.trailing) }
    }
    .overlay(
      RoundedRectangle(cornerRadius: 10).stroke(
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
    session.run("Importing media") {
      let fields = [
        "agent": agent, "title": title, "styleSlug": style, "mode": mode,
        "scriptText": faceless ? script : "", "startAi": String(startAI),
      ]
      let edit = try await desk.api.upload(
        "/api/edits", fields: fields, files: file.map { url in ["file": url] } ?? [:])
      desk.open(edit.rowID, video: true)
    }
  }
}
