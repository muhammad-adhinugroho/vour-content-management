import SwiftUI
import VourContentCore

struct StudioStage: View {
  @Bindable var studio: VideoStudioViewModel
  var presentation = false
  @State private var secondaryBridge = CompositionBridge()
  var body: some View {
    GeometryReader { proxy in
      let aspect = studio.nle.aspectRatio
      let ratio = Double(aspect.width) / Double(aspect.height)
      let width = min(proxy.size.width, proxy.size.height * ratio)
      let size = CGSize(width: width, height: width / ratio)
      ZStack {
        Color.black
        if studio.live {
          HyperFramesWebStage(
            url: studio.base.appending(path: "preview/" + studio.id + "/" + studio.entry),
            time: studio.sourceTime, fit: aspect.fitMode,
            bridge: presentation ? secondaryBridge : studio.activeBridge, size: size
          )
          .id(studio.refresh)

        } else {
          NativeVideoStage(player: studio.player, fit: aspect.fitMode)
        }
        CircleOverlayView(strokes: $studio.marks).allowsHitTesting(studio.drawing)
      }.frame(width: size.width, height: size.height).clipped()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
    .overlay(alignment: .bottom) {
      if !studio.marks.isEmpty {
        Button("Circled on frame · Clear") { studio.marks = [] }
          .padding(8).background(.regularMaterial, in: Capsule()).padding(8)
      }
    }
  }
}

struct VideoStudioView: View {
  @Environment(Workstation.self) private var desk
  @Environment(EngineProcessManager.self) private var manager
  @Environment(\.colorScheme) private var scheme
  @State private var studio: VideoStudioViewModel
  init(id: String) { _studio = State(initialValue: VideoStudioViewModel(id: id)) }
  private var colors: VCMTheme { scheme == .dark ? .dark : .light }

  var body: some View {
    VStack(spacing: 10) {
      header
      if !studio.status.isEmpty || !studio.playbackError.isEmpty {
        HStack {
          Text(
            [studio.status, studio.playbackError].filter { value in !value.isEmpty }.joined(
              separator: " · ")
          )
          .lineLimit(3).textSelection(.enabled)
          if studio.saved == nil && studio.status != "Loading edit" {
            Button("Retry") { Task { await studio.load(manager) } }
          }
          Spacer()
        }
      }
      HStack(spacing: 10) {
        progress.padding(14).frame(width: 180).frame(maxHeight: .infinity, alignment: .top)
          .background(colors.panel, in: RoundedRectangle(cornerRadius: 18))
        VStack(spacing: 9) {
          HStack {
            if !studio.entry.isEmpty {
              Chips(
                ["Live edit", "Rendered video"],
                selection: Binding(
                  get: { studio.live ? "Live edit" : "Rendered video" },
                  set: { mode in
                    studio.live = mode == "Live edit"
                    studio.rebuild()
                  }))
            }
            Spacer()
            Text("\(studio.nle.aspectRatio.width) × \(studio.nle.aspectRatio.height)")
              .foregroundStyle(.secondary)
            Button {
              studio.command("fullscreen")
            } label: {
              Image(systemName: "arrow.up.left.and.arrow.down.right")
            }.help("Fullscreen (F)")
          }
          StudioStage(studio: studio)
          NLETimelineView(studio: studio)
        }.padding(12).background(colors.panel, in: RoundedRectangle(cornerRadius: 18))
        inspector.frame(width: 266).padding(14).background(
          colors.panel, in: RoundedRectangle(cornerRadius: 18))
      }.disabled(studio.saved == nil)
    }.padding(12).monospacedDigit()
      .task { await studio.load(manager) }
      .onChange(of: studio.nle) { studio.changed() }
      .onDisappear {
        manager.onSSEEvent = nil
        studio.close()
      }
      .onReceive(NotificationCenter.default.publisher(for: .studioCommand)) { event in
        if let name = event.object as? String { studio.command(name) }
      }
  }

  private func dimension(_ width: Bool) -> some View {
    TextField(
      width ? "W" : "H",
      value: Binding(
        get: {
          width ? studio.nle.aspectRatio.width : studio.nle.aspectRatio.height
        },
        set: { number in
          studio.nle.applyAspectPreset(
            .custom, customWidth: width ? number : nil, customHeight: width ? nil : number)
        }), format: .number.grouping(.never)
    ).studioTextField().frame(width: 50)
  }

  private var header: some View {
    HStack(spacing: 12) {
      Button {
        desk.back()
      } label: {
        Label("Edits", systemImage: "chevron.left")
      }
      BrandMoonMark().frame(width: 18, height: 18)
      Text(studio.detail["edit"]["title"].string).font(.headline).lineLimit(1)
      Spacer()
      HStack {
        Chips(
          AspectPreset.allCases.map(\.rawValue),
          selection: Binding(
            get: { studio.nle.aspectRatio.preset.rawValue },
            set: { name in
              if let preset = AspectPreset(rawValue: name) { studio.nle.applyAspectPreset(preset) }
            }))
        if studio.nle.aspectRatio.preset == .custom {
          dimension(true)
          Text("×")
          dimension(false)
        }
        Chips(
          ["fill", "fit"],
          selection: Binding(
            get: { studio.nle.aspectRatio.fitMode.rawValue },
            set: { value in studio.nle.aspectRatio.fitMode = FitMode(rawValue: value) ?? .fill }))
        Button("Approve") { studio.approveEdit() }
        Button(studio.exporting ? "Exporting…" : "Export") { studio.exportDual() }.actionButton()
          .disabled(studio.exporting || studio.nle.videoClips.isEmpty)
      }.disabled(studio.saved == nil)
    }
  }

  private var progress: some View {
    VStack(alignment: .leading, spacing: 14) {
      Chips(
        studio.detail["versions"].array.map(\.string),
        selection: Binding(
          get: { studio.detail["edit"]["activeVersion"].string },
          set: { version in
            studio.perform {
              _ = try await studio.api.patch(studio.route, ["activeVersion": .string(version)])
              studio.detail["edit"]["activeVersion"] = .string(version)
              studio.live = version != "Raw" && !studio.entry.isEmpty
              studio.rebuild()
            }
          }))
      Text("Progress").font(.headline)
      Text(studio.detail["edit"]["status"].string.capitalized).foregroundStyle(.secondary)
      ForEach(studio.detail["progressSteps"].array, id: \.self) { step in
        let current = studio.run["currentStepIndex"].int
        HStack(alignment: .top) {
          Image(
            systemName: step["step"].int < current
              ? "checkmark.circle.fill" : "\(step["step"].int).circle")
          Text(step["label"].string).fixedSize(horizontal: false, vertical: true)
        }.foregroundStyle(current == step["step"].int ? colors.fg : colors.muted)
      }
      Divider()
      ScrollView {
        VStack(alignment: .leading, spacing: 8) {
          ForEach(studio.run["steps"].array.reversed(), id: \.self) { step in
            Text(step["label"].string).font(.caption).lineLimit(4)
          }
        }
      }
      if studio.run != .null {
        Button("Stop agent") { studio.perform { _ = try await studio.api.stopRun(id: studio.id) } }
      }
      Button("Show in Finder") { NSWorkspace.shared.open(studio.directory) }
    }
  }
  private var inspector: some View {
    VStack(alignment: .leading, spacing: 14) {
      Chips(["Chat", "Edit", "Script", "Checks"], selection: $studio.inspector)
      switch studio.inspector {
      case "Chat": chat
      case "Edit": mixer
      case "Script":
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 10) {
            ForEach(studio.blocks("captions"), id: \.self) { block in
              Button {
                studio.seek(block["start"].double)
              } label: {
                HStack(alignment: .top) {
                  Text(String(format: "%.2f", block["start"].double)).foregroundStyle(.secondary)
                  Text(block["label"].string)
                }
              }.buttonStyle(.plain)
            }
          }
        }
        Button("Transcribe voice") { studio.transcribe() }
      default:
        Text("Export checks").font(.headline)
        check("HyperFrames entry", !studio.entry.isEmpty)
        check("Video track", !studio.nle.videoClips.isEmpty)
        check(
          "Audio enabled",
          (studio.nle.voiceClips + studio.nle.musicClips + studio.nle.sfxClips).contains { clip in
            !clip.muted && clip.gain > 0
          })
        check("Preview ready", studio.player.currentItem != nil && studio.playbackError.isEmpty)
        ForEach(["out/final.mp4", "out/final-wa.mp4"], id: \.self) { path in
          let present = studio.detail["videos"].array.contains { video in
            video["path"].string == path
          }
          Button {
            NSWorkspace.shared.activateFileViewerSelecting([studio.directory.appending(path: path)])
          } label: {
            check(path, present)
          }.disabled(!present)
        }
        check("Timeline saved", studio.saved == studio.nle)
        check("Approved", studio.detail["edit"]["status"].string == "approved")
        Spacer()
      }
    }.frame(maxHeight: .infinity, alignment: .top)
  }
  private func check(_ text: String, _ ok: Bool) -> some View {
    Label(text, systemImage: ok ? "checkmark.circle" : "circle")
  }
  private var chat: some View {
    VStack(alignment: .leading, spacing: 12) {
      ScrollView {
        LazyVStack(alignment: .leading, spacing: 12) {
          ForEach(studio.timeline["notes"].array, id: \.self) { item in
            VStack(alignment: .leading, spacing: 5) {
              Button(String(format: "%.2fs · %@", item["time"].double, item["status"].string)) {
                studio.seek(item["time"].double)
                studio.marks = (try? item["marks"].decode([[[Double]]].self)) ?? []
              }.font(.caption)
              Text(item["text"].string).textSelection(.enabled)
            }.padding(10).frame(maxWidth: .infinity, alignment: .leading)
              .background(colors.card, in: RoundedRectangle(cornerRadius: 10))
          }
        }
      }
      Text(String(format: "At %.2fs", studio.time)).font(.caption).foregroundStyle(.secondary)
      HStack {
        Button("Change title") { studio.note = "Change the title here to " }
        Button("Cut here") { studio.note = "Cut from here." }
      }
      Button("Ask AI to reflow composition") {
        studio.note =
          "Reflow the composition for \(studio.nle.aspectRatio.width) × \(studio.nle.aspectRatio.height). Keep all captions and subjects visible."
      }
      Chips(
        studio.detail["agents"].array.map { a in a["id"].string }, selection: $studio.agent,
        labels: [
          "claude": "Claude", "codex": "Codex", "opencode": "OpenCode",
          "antigravity": "Antigravity", "freebuff": "Freebuff",
        ])
      TextField("Describe the change at this frame", text: $studio.note, axis: .vertical)
        .studioTextField().onSubmit { studio.sendNote(stopAndSend: studio.run != .null) }
        .lineLimit(3...8).textFieldStyle(.plain).padding(10).background(
          colors.card, in: RoundedRectangle(cornerRadius: 10))
      Button(studio.run == .null ? "Send note" : "Stop and send") {
        studio.sendNote(stopAndSend: studio.run != .null)
      }.actionButton().disabled(studio.note.isEmpty || studio.sending)
    }
  }
  private var mixer: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 12) {
        Text(studio.detail["edit"]["styleSlug"].string.capitalized).font(.headline)
        Text(
          "\(studio.nle.aspectRatio.width) × \(studio.nle.aspectRatio.height) · \(studio.nle.aspectRatio.fitMode.rawValue)"
        )
        Toggle("Auto-duck music", isOn: $studio.nle.autoDuckMusic)
        Text("Ducking \(Int(studio.nle.duckAmountDb)) dB")
        Slider(value: $studio.nle.duckAmountDb, in: -36...0)
        ForEach([Lane.voice, .music, .sfx], id: \.self) { lane in
          Text(lane.rawValue).font(.headline)
          ForEach($studio.nle[dynamicMember: lane.path]) { $clip in
            VStack(alignment: .leading) {
              Text((clip.source as NSString).lastPathComponent).lineLimit(1)
              HStack {
                Toggle("Mute", isOn: $clip.muted)
                Slider(value: $clip.gain, in: 0...2)
                Text("\(Int(clip.gain*100))%")
              }
              if lane == .music {
                Slider(value: $clip.fadeIn, in: 0...max(0.1, clip.duration)) { Text("Fade in") }
                Slider(value: $clip.fadeOut, in: 0...max(0.1, clip.duration)) { Text("Fade out") }
              }
              Button("Remove") {
                studio.lane = lane
                studio.selected = clip.id
                studio.deleteSelectedClip()
              }
            }.padding(10).background(colors.card, in: RoundedRectangle(cornerRadius: 10))
          }
        }
      }
    }
  }
}
