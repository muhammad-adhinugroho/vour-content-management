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
        if studio.preparingPreview && !studio.live {
          ProgressView().controlSize(.small).colorScheme(.dark).accessibilityLabel(
            "Preparing video")
        }
        CircleOverlayView(strokes: $studio.marks).allowsHitTesting(studio.drawing)
      }.frame(width: size.width, height: size.height).clipped()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
    .overlay(alignment: .bottom) {
      if !studio.marks.isEmpty {
        Button("Circled on frame · Clear") { studio.marks = [] }
          .padding(DeskUI.compact)
      }
    }
  }
}

struct VideoStudioView: View {
  @Environment(Workstation.self) private var desk
  @Environment(EngineProcessManager.self) private var manager
  @Environment(\.colorScheme) private var scheme
  @State private var loadAttempt = 0
  @State private var confirmDelete = false
  @State private var studio: VideoStudioViewModel
  init(id: String) { _studio = State(initialValue: VideoStudioViewModel(id: id)) }
  private var colors: VCMTheme { scheme == .dark ? .dark : .light }

  var body: some View {
    VStack(spacing: DeskUI.gap) {
      header.padding(.leading, DeskUI.windowControls)
      if studio.loadingEdit {
        EditorSkeleton(video: true)
      } else if studio.saved == nil {
        VStack(spacing: DeskUI.gap) {
          Text(studio.status).textSelection(.enabled)
          Button("Retry") { loadAttempt += 1 }
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
      } else {
        workspace
      }
    }.padding(DeskUI.panel).monospacedDigit()
      .task(id: loadAttempt) { await studio.load(manager) }
      .onChange(of: studio.nle) { studio.changed() }
      .onDisappear {
        manager.onSSEEvent = nil
        studio.close()
      }
      .confirmationDialog(
        "Delete this video?", isPresented: $confirmDelete, titleVisibility: .visible
      ) {
        Button("Move to Trash", role: .destructive) {
          let id = studio.id
          studio.perform { try await desk.deleteEdit(id) }
        }
      } message: {
        Text(
          "\"\(studio.detail["edit"]["title"].string)\" and its project folder move to the Trash. You can restore them from Finder."
        )
      }
      .onReceive(NotificationCenter.default.publisher(for: .studioCommand)) { event in
        if studio.saved != nil, let name = event.object as? String { studio.command(name) }
      }
  }

  @ViewBuilder private var workspace: some View {
    if !studio.status.isEmpty || !studio.playbackError.isEmpty {
      HStack {
        Text(
          [studio.status, studio.playbackError].filter { value in !value.isEmpty }.joined(
            separator: " · ")
        )
        .lineLimit(3).textSelection(.enabled)
        Spacer()
      }
    }
    HStack(spacing: DeskUI.gap) {
      progress.studioPane().frame(width: 196)
      VStack(spacing: DeskUI.gap) {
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
          Text(verbatim: "\(studio.nle.aspectRatio.width) × \(studio.nle.aspectRatio.height)")
            .foregroundStyle(.secondary)
          Button {
            studio.command("fullscreen")
          } label: {
            Image(systemName: "arrow.up.left.and.arrow.down.right")
          }.buttonStyle(.plain).help("Fullscreen (F)")
        }
        StudioStage(studio: studio)
        NLETimelineView(studio: studio)
      }.studioPane()
      inspector.studioPane().frame(width: 316)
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
    ).studioTextField().frame(width: 60)
  }

  private var header: some View {
    HStack(spacing: DeskUI.gap) {
      Button {
        desk.back()
      } label: {
        Label("Edits", systemImage: "chevron.left")
      }
      VourLogo(size: DeskUI.controlHeight)
      EditableTitle(title: studio.detail["edit"]["title"].string) { studio.rename(to: $0) }
      Button {
        confirmDelete = true
      } label: {
        Image(systemName: "trash")
      }.help("Delete this video").accessibilityLabel("Delete video")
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
        Button("Approve") { studio.approveEdit() }.working(studio.approving, "Approving edit")
        Button("Export") { studio.exportDual() }.actionButton().working(
          studio.exporting, "Exporting both sizes"
        )
        .disabled(studio.exporting || studio.nle.videoClips.isEmpty)
      }.fixedSize(horizontal: true, vertical: false).disabled(studio.saved == nil)
    }
  }

  private var progress: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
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
      HStack {
        Text("Progress").font(.headline)
        if studio.run != .null {
          ProgressView().controlSize(.mini).accessibilityLabel("Agent working")
        }
      }
      Text(studio.detail["edit"]["status"].string.capitalized).foregroundStyle(.secondary)
      VStack(alignment: .leading, spacing: 4) {
        ForEach(studio.detail["progressSteps"].array, id: \.self) { step in phaseRow(step) }
      }
      Spacer(minLength: 0)
      if studio.run != .null {
        Button("Stop agent") { studio.perform { _ = try await studio.api.stopRun(id: studio.id) } }
      } else if studio.canContinue {
        Button("Continue agent") { studio.continueAgent() }.working(studio.continuing, "Continuing")
      }
      Button("Show in Finder") { NSWorkspace.shared.open(studio.directory) }
    }
  }
  /// One progress phase, like a checklist: done, working (spinner, highlighted row), stopped or not reached yet.
  /// The individual steps are shown in the chat, not here.
  private func phaseRow(_ step: JSON) -> some View {
    let state = AgentSteps.phaseState(
      step["step"].int, running: studio.run != .null, current: studio.run["currentStepIndex"].int,
      finished: ["ready", "approved"].contains(studio.detail["edit"]["status"].string),
      reached: AgentSteps.reached(studio.shownSteps))
    return HStack(alignment: .top, spacing: 10) {
      Group {
        switch state {
        case .done: Image(systemName: "checkmark.circle.fill")
        case .current: ProgressView().controlSize(.small)
        case .stopped: Image(systemName: "pause.circle")
        case .pending: Image(systemName: "circle")
        }
      }.frame(width: 18, height: 18)
      Text(step["label"].string).fixedSize(horizontal: false, vertical: true)
    }
    .padding(.vertical, 8).padding(.horizontal, 10)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(state == .current ? colors.card : Color.clear, in: DeskUI.control)
    .foregroundStyle(state == .pending ? colors.muted : colors.fg)
    .accessibilityElement(children: .combine)
    .accessibilityValue(
      state == .done ? "Done" : state == .current ? "In progress" : state == .stopped ? "Stopped" : "Not started")
  }

  private var inspector: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      Chips(["Chat", "Edit", "Script", "Checks"], selection: $studio.inspector)
      switch studio.inspector {
      case "Chat": chat
      case "Edit": mixer
      case "Script":
        ScrollView {
          LazyVStack(alignment: .leading, spacing: DeskUI.gap) {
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
        Button("Transcribe voice") { studio.transcribe() }.working(
          studio.transcribing, "Transcribing voice")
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
  /// One agent run's steps as compact chat lines: commands, file edits, searches. The raw command on hover.
  private func stepBlock(_ item: ChatItem) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(item.agent.isEmpty ? "Agent" : item.agent.capitalized).font(.caption.weight(.semibold))
        .foregroundStyle(.secondary)
      ForEach(Array(item.steps.enumerated()), id: \.offset) { _, step in
        HStack(alignment: .top, spacing: 8) {
          Image(systemName: AgentSteps.symbol(for: step["type"].string)).frame(width: 14).foregroundStyle(.secondary)
          VStack(alignment: .leading, spacing: 2) {
            Text(step["label"].string).lineLimit(3).fixedSize(horizontal: false, vertical: true)
            if ["run", "render", "check"].contains(step["type"].string), !step["detail"].string.isEmpty {
              Text(step["detail"].string).font(.caption.monospaced()).foregroundStyle(.secondary).lineLimit(2)
            }
          }
        }.font(.caption).help(step["detail"].string).textSelection(.enabled)
      }
    }.padding(DeskUI.gap).frame(maxWidth: .infinity, alignment: .leading)
      .background(colors.card, in: DeskUI.control)
  }

  @ViewBuilder private func chatRow(_ item: ChatItem) -> some View {
    switch item.kind {
    case .note:
      let saved = studio.timeline["notes"].array.first { $0["id"].string == item.noteId }
      VStack(alignment: .leading, spacing: 5) {
        if let time = item.time {
          Button(String(format: "%.2fs%@", time, saved.map { " · " + $0["status"].string } ?? "")) {
            studio.seek(time)
            studio.marks = (try? saved?["marks"].decode([[[Double]]].self)) ?? []
          }.font(.caption)
        }
        Text(item.text).textSelection(.enabled)
      }.padding(DeskUI.gap).frame(maxWidth: .infinity, alignment: .leading)
        .background(colors.panel, in: DeskUI.control)
        .overlay(DeskUI.control.stroke(colors.border))
    case .steps:
      stepBlock(item)
    case .reply, .failed:
      VStack(alignment: .leading, spacing: 4) {
        Label(item.kind == .failed ? "Agent stopped with an error" : (item.agent.isEmpty ? "Agent" : item.agent.capitalized),
              systemImage: item.kind == .failed ? "exclamationmark.triangle" : "sparkles")
          .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
        Text(item.text).textSelection(.enabled).fixedSize(horizontal: false, vertical: true)
      }.padding(DeskUI.gap).frame(maxWidth: .infinity, alignment: .leading)
        .background(colors.card, in: DeskUI.control)
    case .stopped:
      Label("Agent stopped", systemImage: "stop.circle").font(.caption).foregroundStyle(.secondary)
    }
  }

  private var chat: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      ScrollViewReader { proxy in
      ScrollView {
        LazyVStack(alignment: .leading, spacing: DeskUI.gap) {
          ForEach(studio.chatItems) { item in chatRow(item) }
          if studio.run != .null {
            HStack(spacing: 6) {
              ProgressView().controlSize(.mini)
              Text("Agent is working").font(.caption).foregroundStyle(.secondary)
            }
          }
          Color.clear.frame(height: 1).id("chat-end")
        }
      }
      // follow the conversation: every new note, step or reply scrolls to the newest line
      .onChange(of: studio.detail["chat"].array.count) { withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo("chat-end", anchor: .bottom) } }
      .onChange(of: studio.run != .null) { proxy.scrollTo("chat-end", anchor: .bottom) }
      .onAppear { proxy.scrollTo("chat-end", anchor: .bottom) }
      }
      Text(String(format: "At %.2fs", studio.time)).font(.caption).foregroundStyle(.secondary)
      AISelector(provider: $studio.agent, modelID: $studio.modelID, agentOnly: true)
      TextField("Describe the change at this frame", text: $studio.note, axis: .vertical)
        .studioTextField().onSubmit { studio.sendNote(stopAndSend: studio.run != .null) }
        .lineLimit(3...6)
      Button(studio.run == .null ? "Send note" : "Stop and send") {
        studio.sendNote(stopAndSend: studio.run != .null)
      }.actionButton().disabled(studio.note.isEmpty).working(studio.sending, "Sending note")
    }
  }
  private var mixer: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: DeskUI.gap) {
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
            }.padding(DeskUI.gap).background(colors.card, in: DeskUI.control)
          }
        }
      }
    }
  }
}
