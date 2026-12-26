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
          let previewURL: URL = {
            var comps = URLComponents(
              url: studio.base.appending(path: "preview/" + studio.id + "/" + studio.entry),
              resolvingAgainstBaseURL: false)
            comps?.queryItems = [URLQueryItem(name: "v", value: String(studio.refresh))]
            return comps?.url ?? studio.base.appending(path: "preview/" + studio.id + "/" + studio.entry)
          }()
          HyperFramesWebStage(
            url: previewURL,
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
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var loadAttempt = 0
  @State private var confirmDelete = false
  @State private var confirmUnsavedBack = false
  @State private var showProgress = true
  @State private var showInspector = true
  @State private var showFormatPopover = false
  @State private var showMorePopover = false
  @State private var studio: VideoStudioViewModel
  init(id: String) { _studio = State(initialValue: VideoStudioViewModel(id: id)) }
  private var colors: VCMTheme { scheme == .dark ? .dark : .light }

  var body: some View {
    VStack(spacing: DeskUI.compact) {
      header
      Group {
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
      }
      .padding(.horizontal, DeskUI.panel)
      .padding(.bottom, DeskUI.panel)
    }.monospacedDigit()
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
      .confirmationDialog(
        "Unsaved draft changes", isPresented: $confirmUnsavedBack, titleVisibility: .visible
      ) {
        Button("Save & Leave") {
          studio.saveDraft { desk.back() }
        }
        Button("Discard Draft", role: .destructive) {
          studio.discardDraft()
          desk.back()
        }
        Button("Cancel", role: .cancel) {}
      } message: {
        Text("Your timeline edits are currently in draft. Save them before leaving or discard them?")
      }
      .overlay(alignment: .top) {
        if let toast = studio.toast {
          ToastBanner(
            message: toast.message,
            tone: toast.tone,
            onDismiss: { studio.dismissToast() }
          )
          .padding(.top, DeskUI.toolbarHeight + 6)
          .padding(.horizontal, DeskUI.panel)
          .transition(.move(edge: .top).combined(with: .opacity))
        }
      }
      .animation(
        reduceMotion ? nil : .spring(duration: 0.24, bounce: 0.12),
        value: studio.toast?.id
      )
      .onReceive(NotificationCenter.default.publisher(for: .studioCommand)) { event in
        if studio.saved != nil, let name = event.object as? String { studio.command(name) }
      }
  }

  @ViewBuilder private var workspace: some View {
    HStack(spacing: DeskUI.gap) {
      if showProgress {
        progress.studioPane().frame(width: 196)
      }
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
      if showInspector {
        inspector.studioPane().frame(width: 316)
      }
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

  private var aspectLabel: String {
    let ratio = studio.nle.aspectRatio
    return ratio.preset == .custom ? "\(ratio.width)×\(ratio.height)" : ratio.preset.rawValue
  }

  private var isApproved: Bool {
    studio.detail["edit"]["status"].string == "approved"
  }

  private func togglePane(_ flag: Binding<Bool>) {
    if reduceMotion {
      flag.wrappedValue.toggle()
    } else {
      withAnimation(.easeOut(duration: 0.15)) { flag.wrappedValue.toggle() }
    }
  }

  private var header: some View {
    HStack(spacing: 4) {
      Button {
        togglePane($showProgress)
      } label: {
        Image(systemName: "sidebar.left")
      }
      .toolbarButton(active: showProgress)
      .help(showProgress ? "Hide progress sidebar" : "Show progress sidebar")
      .accessibilityLabel("Toggle progress sidebar")

      Button {
        if studio.hasUnsavedDraft {
          confirmUnsavedBack = true
        } else {
          desk.back()
        }
      } label: {
        Image(systemName: "arrow.left")
      }
      .toolbarButton()
      .help("Back to Edits")
      .accessibilityLabel("Back to Edits")

      HStack(spacing: DeskUI.compact) {
        VourLogo(size: 18)
        EditableTitle(title: studio.detail["edit"]["title"].string) { studio.rename(to: $0) }
        if studio.hasUnsavedDraft {
          HStack(spacing: 5) {
            Circle()
              .fill(colors.warn)
              .frame(width: 6, height: 6)
            Text("Draft")
              .font(.system(size: 11, weight: .semibold))
              .foregroundStyle(colors.fg)
          }
          .padding(.horizontal, 8)
          .padding(.vertical, 3)
          .background(colors.elevated, in: Capsule())
          .overlay(Capsule().strokeBorder(colors.warn.opacity(0.45)))
          .help("Unsaved changes — press ⌘S or click Save to save")
        }
      }
      .padding(.leading, 4)

      HStack(spacing: 4) {
        Button {
          showFormatPopover.toggle()
        } label: {
          HStack(spacing: 4) {
            Text(aspectLabel)
            if studio.nle.aspectRatio.fitMode == .fit {
              Text("Fit").foregroundStyle(colors.muted)
            }
          }
        }
        .toolbarButton(active: showFormatPopover)
        .disabled(studio.saved == nil)
        .help(
          "Canvas format: \(studio.nle.aspectRatio.width) × \(studio.nle.aspectRatio.height) (\(studio.nle.aspectRatio.fitMode.rawValue))"
        )
        .accessibilityLabel("Canvas format, \(aspectLabel)")
        .deskPopover(isPresented: $showFormatPopover) { formatPopover }

        Button {
          showMorePopover.toggle()
        } label: {
          if studio.approving {
            ProgressView().controlSize(.mini).accessibilityLabel("Approving edit")
          } else {
            Image(systemName: "ellipsis")
              .rotationEffect(.degrees(90))
          }
        }
        .toolbarButton(active: showMorePopover)
        .help("More actions")
        .accessibilityLabel("More actions")
        .deskPopover(isPresented: $showMorePopover) { morePopover }

        Button(studio.savingDraft ? "Saving…" : "Save") { studio.saveDraft() }
          .toolbarButton(active: studio.hasUnsavedDraft)
          .disabled(studio.saved == nil || !studio.hasUnsavedDraft || studio.savingDraft)
          .help(studio.hasUnsavedDraft ? "Save draft changes (⌘S)" : "All changes saved")

        Button("Export") { studio.exportDual() }
          .toolbarButton(prominent: true)
          .working(studio.exporting, "Exporting")
          .disabled(studio.saved == nil || studio.exporting || studio.nle.videoClips.isEmpty)
          .help("Export full and WhatsApp sizes")

        Button {
          togglePane($showInspector)
        } label: {
          Image(systemName: "sidebar.right")
        }
        .toolbarButton(active: showInspector)
        .help(showInspector ? "Hide inspector" : "Show inspector")
        .accessibilityLabel("Toggle inspector")
      }
      .fixedSize(horizontal: true, vertical: false)
    }
    .frame(height: DeskUI.toolbarHeight)
    .padding(.leading, DeskUI.windowControls)
    .padding(.trailing, DeskUI.panel)
  }

  private var formatPopover: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      HStack {
        Text("Canvas").font(.subheadline.weight(.semibold))
        Spacer()
        Text(verbatim: "\(studio.nle.aspectRatio.width) × \(studio.nle.aspectRatio.height)")
          .font(.caption.monospacedDigit())
          .foregroundStyle(.secondary)
      }
      Chips(
        AspectPreset.allCases.map(\.rawValue),
        selection: Binding(
          get: { studio.nle.aspectRatio.preset.rawValue },
          set: { name in
            if let preset = AspectPreset(rawValue: name) { studio.nle.applyAspectPreset(preset) }
          }))
      if studio.nle.aspectRatio.preset == .custom {
        HStack(spacing: DeskUI.compact) {
          dimension(true)
          Text("×").foregroundStyle(.secondary)
          dimension(false)
        }
      }
      VStack(alignment: .leading, spacing: 6) {
        Text("Framing").font(.caption).foregroundStyle(.secondary)
        Chips(
          ["fill", "fit"],
          selection: Binding(
            get: { studio.nle.aspectRatio.fitMode.rawValue },
            set: { value in studio.nle.aspectRatio.fitMode = FitMode(rawValue: value) ?? .fill }))
      }
    }
    .padding(DeskUI.panel)
    .frame(width: 280)
  }

  private var morePopover: some View {
    VStack(alignment: .leading, spacing: 2) {
      PopoverActionRow(
        title: isApproved ? "Approved" : "Approve",
        systemImage: isApproved ? "checkmark.circle.fill" : "checkmark.circle",
        trailingSymbol: isApproved ? "checkmark" : nil
      ) {
        showMorePopover = false
        studio.approveEdit()
      }
      .disabled(studio.saved == nil || studio.approving)

      PopoverActionRow(title: "Show in Finder", systemImage: "folder") {
        showMorePopover = false
        NSWorkspace.shared.open(studio.directory)
      }
      .disabled(studio.saved == nil)

      Divider().padding(.vertical, 4)

      PopoverActionRow(title: "Delete video…", systemImage: "trash", destructive: true) {
        showMorePopover = false
        confirmDelete = true
      }
    }
    .padding(DeskUI.compact)
    .frame(width: 196)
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
  private func formatTimestamp(_ seconds: Double) -> String {
    let clamped = max(0, seconds)
    let minutes = Int(clamped) / 60
    let remainder = clamped - Double(minutes * 60)
    return String(format: "%d:%04.1f", minutes, remainder)
  }

  private var activeAgentLabel: String {
    let raw = studio.run != .null ? studio.run["agent"].string : ""
    let slug = raw.isEmpty ? studio.agent : raw
    switch slug.lowercased() {
    case "claude", "local-claude": return "Claude"
    case "codex", "local-codex": return "Codex"
    case "opencode", "local-opencode": return "OpenCode"
    case "gemini", "local-gemini": return "Gemini"
    default: return slug.isEmpty ? "AI" : slug.capitalized
    }
  }

  private var activePhaseLabel: String {
    let current = studio.run["currentStepIndex"].int
    if let step = studio.detail["progressSteps"].array.first(where: { $0["step"].int == current }),
       !step["label"].string.isEmpty {
      return step["label"].string
    }
    if let lastLabel = studio.shownSteps.last?["label"].string, !lastLabel.isEmpty {
      return lastLabel
    }
    return "Applying changes"
  }

  private var noteItems: [ChatItem] {
    studio.chatItems.filter { $0.kind == .note }
  }

  private func changeCard(_ item: ChatItem, isLatest: Bool) -> some View {
    let saved = studio.timeline["notes"].array.first { $0["id"].string == item.noteId }
    let status = saved?["status"].string ?? ""
    let isRunning = isLatest && studio.run != .null && (status == "sent" || status == "queued" || status.isEmpty)
    let shape = RoundedRectangle(cornerRadius: 12, style: .continuous)
    let badgeShape = RoundedRectangle(cornerRadius: 6, style: .continuous)

    return VStack(alignment: .leading, spacing: 10) {
      if let time = item.time {
        Button {
          studio.seek(time)
          studio.marks = (try? saved?["marks"].decode([[[Double]]].self)) ?? []
        } label: {
          HStack(spacing: 5) {
            Image(systemName: "clock")
              .font(.system(size: 10.5, weight: .regular))
            Text(formatTimestamp(time))
              .font(.system(size: 11.5, weight: .medium).monospacedDigit())
          }
          .foregroundStyle(colors.muted)
          .padding(.horizontal, 8)
          .padding(.vertical, 4)
          .background(colors.elevated, in: badgeShape)
          .contentShape(badgeShape)
        }
        .buttonStyle(VCMPressableButtonStyle())
        .help("Jump to \(formatTimestamp(time))")
      }

      Text(item.text)
        .font(.system(size: 13.5, weight: .regular))
        .foregroundStyle(colors.fg)
        .textSelection(.enabled)
        .fixedSize(horizontal: false, vertical: true)

      HStack(spacing: 7) {
        if isRunning {
          SpinnerRing(size: 13, lineWidth: 1.6)
          Text("With \(activeAgentLabel)")
            .font(.system(size: 12, weight: .regular))
            .foregroundStyle(colors.muted)
        } else if status == "failed" {
          Image(systemName: "exclamationmark.triangle")
            .font(.system(size: 11))
            .foregroundStyle(colors.bad)
          Text("Failed")
            .font(.system(size: 12, weight: .regular))
            .foregroundStyle(colors.bad)
        } else if status == "done" {
          Image(systemName: "checkmark")
            .font(.system(size: 10.5, weight: .semibold))
            .foregroundStyle(colors.muted)
          Text("With \(activeAgentLabel)")
            .font(.system(size: 12, weight: .regular))
            .foregroundStyle(colors.muted)
        } else if status == "sent" || status == "queued" {
          Image(systemName: "pause.circle")
            .font(.system(size: 11))
            .foregroundStyle(colors.muted)
          Text("Stopped")
            .font(.system(size: 12, weight: .regular))
            .foregroundStyle(colors.muted)
        }
      }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(colors.card, in: shape)
    .overlay(shape.strokeBorder(colors.border).allowsHitTesting(false))
  }

  private var activeRunCard: some View {
    let shape = RoundedRectangle(cornerRadius: 12, style: .continuous)
    return VStack(alignment: .leading, spacing: 10) {
      Text(activePhaseLabel)
        .font(.system(size: 13.5, weight: .regular))
        .foregroundStyle(colors.fg)
        .fixedSize(horizontal: false, vertical: true)
      HStack(spacing: 7) {
        SpinnerRing(size: 13, lineWidth: 1.6)
        Text("With \(activeAgentLabel)")
          .font(.system(size: 12, weight: .regular))
          .foregroundStyle(colors.muted)
      }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(colors.card, in: shape)
    .overlay(shape.strokeBorder(colors.border).allowsHitTesting(false))
  }

  private var chat: some View {
    let notes = noteItems
    let hasActiveNote: Bool = {
      guard studio.run != .null, let last = notes.last else { return false }
      let status = studio.timeline["notes"].array.first { $0["id"].string == last.noteId }?["status"].string ?? ""
      return status == "sent" || status == "queued" || status.isEmpty
    }()

    return VStack(alignment: .leading, spacing: DeskUI.gap) {
      ScrollViewReader { proxy in
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 10) {
            if notes.isEmpty && studio.run == .null {
              Text("Circle a frame or describe a change below.")
                .font(.system(size: 12.5))
                .foregroundStyle(colors.muted)
                .padding(.top, 4)
            }
            ForEach(Array(notes.enumerated()), id: \.element.id) { index, item in
              changeCard(item, isLatest: index == notes.count - 1)
            }
            if studio.run != .null && !hasActiveNote {
              activeRunCard
            }
            Color.clear.frame(height: 1).id("chat-end")
          }
        }
        .onChange(of: notes.count) {
          withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo("chat-end", anchor: .bottom) }
        }
        .onChange(of: studio.run != .null) { proxy.scrollTo("chat-end", anchor: .bottom) }
        .onAppear { proxy.scrollTo("chat-end", anchor: .bottom) }
      }
      HStack(spacing: 5) {
        Image(systemName: "clock").font(.system(size: 10.5))
        Text(formatTimestamp(studio.time)).font(.system(size: 11.5).monospacedDigit())
      }
      .foregroundStyle(colors.muted)
      AISelector(provider: $studio.agent, modelID: $studio.modelID, agentOnly: true)
      TextField("Describe the change at this frame", text: $studio.note, axis: .vertical)
        .studioTextField().onSubmit { studio.sendNote(stopAndSend: studio.run != .null) }
        .lineLimit(3...6)
      Button {
        studio.sendNote(stopAndSend: studio.run != .null)
      } label: {
        Text(studio.run == .null ? "Send note" : "Stop and send")
          .frame(maxWidth: .infinity)
      }
      .actionButton().disabled(studio.note.isEmpty).working(studio.sending, "Sending note")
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
              HStack {
                Button("Copy") {
                  studio.copyClip(id: clip.id, lane: lane)
                }
                Button("Duplicate") {
                  studio.duplicateClip(id: clip.id, lane: lane)
                }
                Spacer()
                Button("Remove") {
                  studio.lane = lane
                  studio.selected = clip.id
                  studio.deleteSelectedClip()
                }
              }
            }.padding(DeskUI.gap).background(colors.card, in: DeskUI.control)
          }
        }
      }
    }
  }
}
