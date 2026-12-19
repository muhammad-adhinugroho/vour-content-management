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
  @State private var style = EditsLandingView.defaultStyle(for: "footage")
  @State private var script = ""
  @State private var title = ""
  @State private var preview: URL?
  @State private var file: URL?
  @State private var targeted = false
  @State private var startAI = true
  @State private var styles = [JSON]()
  @State private var pendingDelete = [JSON]()
  @State private var selecting = false
  @State private var selection = EditSelection()
  /// Faceless builds from a script and may carry a voiceover; footage and screen need a video file.
  private var usesScript: Bool { mode == "faceless" }
  private var needsVideo: Bool { !usesScript }
  private var acceptedTypes: [UTType] { Self.acceptedTypes(for: mode, style: style) }

  /// Screen recordings are video only; footage may also arrive as audio, except for Vour Adaptive,
  /// which stages the take's picture and so needs a video.
  static func acceptedTypes(for mode: String, style: String = "") -> [UTType] {
    let videoOnly = mode == "screen" || (mode == "footage" && style == "vour-adaptive")
    return videoOnly ? [.movie] : [.movie, .audio]
  }

  static func accepts(_ url: URL, mode: String, style: String = "") -> Bool {
    guard let type = UTType(filenameExtension: url.pathExtension) else { return false }
    return acceptedTypes(for: mode, style: style).contains(where: { type.conforms(to: $0) })
  }

  /// The style to select after the mode changes. Another mode's default never carries over
  /// (faceless-reel into footage, vour-adaptive into faceless); a user pick that is still
  /// offered survives (footage and screen share a default). Empty list means not loaded yet.
  static func styleAfterModeChange(current: String, to mode: String, styles: [JSON]) -> String {
    let fallback = defaultStyle(for: mode)
    if styles.isEmpty { return fallback }
    let offered = visibleStyles(styles, mode: mode).map { $0.text("slug") }
    let otherDefaults = Set(["footage", "faceless"].map(defaultStyle(for:))).subtracting([fallback])
    if offered.contains(current) && !otherDefaults.contains(current) { return current }
    if offered.contains(fallback) { return fallback }
    return offered.first ?? fallback
  }

  static func defaultStyle(for mode: String) -> String {
    mode == "faceless" ? "faceless-reel" : "vour-adaptive"
  }

  /// Chip order follows the engine list (Vour Adaptive first); the current pick stays visible.
  static func chipOrder(_ styles: [JSON], selected: String) -> [String] {
    var order = [String]()
    for slug in styles.map({ $0.text("slug") }) where !order.contains(slug) { order.append(slug) }
    if !order.contains(selected) { order.append(selected) }
    return order
  }

  /// Styles offered for a mode: a style with a `modes` list shows only for those modes, one
  /// without shows everywhere. Storyboard stays hidden for faceless.
  static func visibleStyles(_ styles: [JSON], mode: String) -> [JSON] {
    styles.filter { item in
      if mode == "faceless" && item.text("slug") == "storyboard" { return false }
      let modes = item["modes"].array
      return modes.isEmpty || modes.contains { $0.string == mode }
    }
  }

  var body: some View {
    DeskPage(title: "Video edits", session: session) {
      HStack {
        Chips(
          ["footage", "screen", "faceless"], selection: $mode,
          labels: ["footage": "From my footage", "screen": "Screen + hands"]
        )
        .onChange(of: mode) { _, next in
          style = Self.styleAfterModeChange(current: style, to: next, styles: styles)
          if let file, !Self.accepts(file, mode: next, style: style) { self.file = nil }
        }
        .onChange(of: style) { _, next in
          if let file, !Self.accepts(file, mode: mode, style: next) { self.file = nil }
        }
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
        if usesScript {
          TextField("Paste your script or describe the video", text: $script, axis: .vertical)
            .lineLimit(3...8)
        }
        AISelector(provider: $agent, modelID: $modelID, agentOnly: true)
        Text("Editing style").font(.headline)
        let offered = Self.visibleStyles(styles, mode: mode)
        let names = Dictionary(
          offered.map { item in (item.text("slug"), item.text("title")) },
          uniquingKeysWith: { first, _ in first })
        let order = Self.chipOrder(offered, selected: style)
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
          Chips(order, selection: $style, labels: names)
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
                && (needsVideo || script.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty))
        }
      }.insetPanel().disabled(session.busy != nil)
      editsHeader
      if session.loading {
        LoadingGrid()
      } else if session.data["edits"].array.isEmpty {
        Text("No edits yet. Import a take or try a sample.").foregroundStyle(.secondary)
      }
      LazyVGrid(
        columns: [GridItem(.adaptive(minimum: 240), spacing: DeskUI.gap)], spacing: DeskUI.gap
      ) {
        ForEach(session.data["edits"].array, id: \.rowID) { row in
          let chosen = selecting && selection.contains(row.rowID)
          Button {
            if selecting { selection.toggle(row.rowID) } else { desk.open(row.rowID, video: true) }
          } label: {
            VStack(alignment: .leading, spacing: DeskUI.gap) {
              HStack {
                Label(row.text("styleSlug"), systemImage: "film")
                Spacer()
                Text(row.text("activeVersion")).opacity(selecting ? 0 : 1)
              }.foregroundStyle(.secondary)
              Text(row.text("title")).font(.headline).lineLimit(2, reservesSpace: true)
              Text("\(row.text("status")) · \(row["durationSec"].double, specifier: "%.1f") s")
                .monospacedDigit().foregroundStyle(.secondary)
            }.insetPanel()
              .overlay(alignment: .topTrailing) {
                if selecting {
                  Image(systemName: chosen ? "checkmark.circle.fill" : "circle")
                    .font(.title3).padding(DeskUI.gap).accessibilityHidden(true)
                }
              }
              .overlay {
                if chosen { RoundedRectangle(cornerRadius: 18).strokeBorder(.primary, lineWidth: 2) }
              }
          }.buttonStyle(VCMPressableButtonStyle())
            .accessibilityAddTraits(chosen ? .isSelected : [])
            .contextMenu {
              Button("Delete…", systemImage: "trash", role: .destructive) { pendingDelete = [row] }
            }
        }
      }
    }.confirmationDialog(
      pendingDelete.count == 1 ? "Delete this video?" : "Delete \(pendingDelete.count) videos?",
      isPresented: Binding(get: { !pendingDelete.isEmpty }, set: { if !$0 { pendingDelete = [] } }),
      titleVisibility: .visible
    ) {
      Button(
        pendingDelete.count == 1 ? "Move to Trash" : "Move \(pendingDelete.count) to Trash",
        role: .destructive
      ) { delete(pendingDelete) }
    } message: {
      Text(
        pendingDelete.count == 1
          ? "\"\(pendingDelete.first?.text("title") ?? "")\" and its project folder move to the Trash. You can restore them from Finder."
          : "These videos and their project folders move to the Trash. You can restore them from Finder.")
    }.moduleLoad(session) {
      async let edits = desk.api.get("/api/edits")
      async let library = desk.api.get("/api/studio/styles")
      let result = try await (edits, library)
      session.data = result.0
      styles = result.1["styles"].array
    }
  }

  private var editRows: [JSON] { session.data["edits"].array }
  private var editIDs: [String] { editRows.map(\.rowID) }

  private var editsHeader: some View {
    HStack(spacing: DeskUI.gap) {
      Text("Your edits").font(.title2.weight(.semibold))
      Spacer()
      if selecting {
        Text("\(selection.count) selected").foregroundStyle(.secondary)
        Button(selection.allSelected(of: editIDs) ? "Select none" : "Select all") {
          if selection.allSelected(of: editIDs) { selection.clear() } else { selection.selectAll(editIDs) }
        }
        Button("Delete (\(selection.count))…", systemImage: "trash", role: .destructive) {
          let chosen = selection.ordered(in: editIDs)
          pendingDelete = editRows.filter { chosen.contains($0.rowID) }
        }.disabled(selection.count == 0 || session.blocked)
        Button("Done") {
          selecting = false
          selection.clear()
        }
      } else if !editRows.isEmpty {
        Button("Select", systemImage: "checkmark.circle") { selecting = true }
          .disabled(session.blocked)
      }
    }
  }

  private struct DeleteFailure: LocalizedError {
    let titles: [String]
    var errorDescription: String? { "Could not delete: " + titles.joined(separator: ", ") }
  }

  /// Deletes one at a time so a failure never hides the ones that worked; failures stay selected.
  private func delete(_ rows: [JSON]) {
    pendingDelete = []
    session.run(.refresh) {
      var failed = [String]()
      for row in rows {
        do {
          try await desk.deleteEdit(row.rowID)
          session.data["edits"] = .array(session.data["edits"].array.filter { $0.rowID != row.rowID })
        } catch {
          failed.append(row.text("title"))
        }
      }
      selection.prune(keeping: session.data["edits"].array.map(\.rowID))
      if selection.count == 0 { selecting = false }
      if !failed.isEmpty { throw DeleteFailure(titles: failed) }
    }
  }

  private var dropZone: some View {
    HStack {
      Button {
        if let url = pickFile(acceptedTypes) { file = url }
      } label: {
        Label(
          file?.lastPathComponent
            ?? (usesScript
              ? "Drop a voiceover or browse (optional)"
              : mode == "screen"
                ? "Drop your screen recording here, or browse"
                : acceptedTypes == [.movie]
                  ? "Drop your video here, or browse"
                  : "Drop video or audio here, or browse"),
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
        Self.accepts(url, mode: mode, style: style)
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
        "scriptText": usesScript ? script : "", "startAi": String(startAI),
      ]
      let edit = try await desk.api.upload(
        "/api/edits", fields: fields, files: file.map { url in ["file": url] } ?? [:])
      desk.open(edit.rowID, video: true)
    }
  }
}
