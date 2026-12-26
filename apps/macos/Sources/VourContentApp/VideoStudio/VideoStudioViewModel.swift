import AVFoundation
import SwiftUI
import UniformTypeIdentifiers
import VourContentCore

enum Lane: String, CaseIterable {
  case video = "Video"
  case voice = "Voice"
  case music = "Music"
  case sfx = "SFX"
  var path: WritableKeyPath<NLEState, [NLEClip]> {
    switch self {
    case .video: \.videoClips
    case .voice: \.voiceClips
    case .music: \.musicClips
    case .sfx: \.sfxClips
    }
  }
  var clipboardLane: NLEClipboardLane {
    switch self {
    case .video: .video
    case .voice: .voice
    case .music: .music
    case .sfx: .sfx
    }
  }
  init(_ clipboardLane: NLEClipboardLane) {
    switch clipboardLane {
    case .video: self = .video
    case .voice: self = .voice
    case .music: self = .music
    case .sfx: self = .sfx
    }
  }
}

@MainActor @Observable
final class VideoStudioViewModel {
  let id: String
  var api = EngineAPIClient()
  var base = URL(string: "http://127.0.0.1:4801")!
  var detail: JSON = [:]
  var nle = NLEState()
  var saved: NLEState?
  var status = ""
  struct ToastItem: Equatable, Identifiable {
    let id = UUID()
    let message: String
    let tone: ToastTone
  }
  var toast: ToastItem?
  var history = NLEHistory()
  var loadingEdit = true
  var loadingEffects = false
  var transcribing = false
  var approving = false
  var savingDraft = false
  var uploading: String?
  var preparingPreview = false
  var playbackError = ""
  var selected: String?
  var lane = Lane.video
  var clipboard: NLEClipboardItem?
  var ripple = true
  var time = 0.0
  var zoom = 1.0
  var speed: Float = 1
  var muted = false
  var playing = false
  var live = false
  var drawing = false
  var marks: [[[Double]]] = []
  var note = ""
  var agent = "claude"
  var modelID = ""
  var inspector = "Chat"
  var effects: [SFXItem] = []
  var run: JSON = .null
  /// Steps of the most recent run, kept after it ends so the panel still explains what happened.
  var lastSteps: JSON = []
  var continuing = false
  var exporting = false
  var sending = false
  var recording = false
  var savingCaption = false
  var refresh = 0
  var filmstripImages: [String: NSImage] = [:]
  let player = AVPlayer()
  let audition = AVPlayer()
  let mic = MicRecorderService()
  let fullscreen = StageFullscreenController()
  let activeBridge = CompositionBridge()
  private var observer: Any?
  private var builder: Task<Void, Never>?
  private var pending: Task<Void, Error>?
  private var toastTask: Task<Void, Never>?
  private var lastCommittedNLE: NLEState?
  private var lastContinuousEditAt = Date.distantPast
  private var recordStart = 0.0
  private var sourceLengths: [String: Double] = [:]

  init(id: String) { self.id = id }
  var route: String { "/api/edits/" + id }
  var directory: URL { URL(fileURLWithPath: detail["edit"]["projectDir"].string) }
  var entry: String { detail["entries"].array.first?["entry"].string ?? "" }
  var timeline: JSON { detail["timeline"] }
  func blocks(_ key: String) -> [JSON] {
    let items = timeline[key].array
    if key == "captions" && timeline["captionsOnTimeline"].bool { return items }
    return nle.videoClips.flatMap { clip in
      items.compactMap { item -> JSON? in
        let start = max(item["start"].double, clip.sourceIn)
        let end = min(item["start"].double + item["duration"].double, clip.sourceOut)
        guard end > start else { return nil }
        var block = item
        block["start"] = .number(clip.timelineStart + start - clip.sourceIn)
        block["duration"] = .number(end - start)
        return block
      }
    }
  }

  var duration: Double { max(0.1, nle.totalDuration) }
  var clock: String {
    "\(TimelineZoom.formatTimecodeMs(time)) / \(TimelineZoom.formatTimecodeMs(duration))"
  }
  var scrubber: Binding<Double> { Binding(get: { self.time }, set: { t in self.seek(t) }) }
  var sourceTime: Double? { nle.timelineToSourceTime(min(time, duration - 0.0001))?.sourceTime }
  var filmstripPaths: [String] { timeline["filmstrip"].array.map(\.string) }
  var filmstripLoadKey: String { "\(directory.path)|\(refresh)|\(filmstripPaths.joined(separator: ","))" }

  func loadFilmstripImages() async {
    let paths = filmstripPaths
    guard !paths.isEmpty else {
      filmstripImages = [:]
      return
    }
    let dir = directory
    let baseURL = base
    let mediaRoute = route
    let loaded: [String: NSImage] = await Task.detached(priority: .userInitiated) {
      var map: [String: NSImage] = [:]
      map.reserveCapacity(paths.count)
      for rel in paths {
        if Task.isCancelled { return [:] }
        let fileURL = dir.appending(path: rel)
        if let image = NSImage(contentsOf: fileURL) {
          map[rel] = image
        } else {
          let remote = baseURL.appending(path: mediaRoute + "/media/" + rel)
          if let (data, _) = try? await URLSession.shared.data(from: remote),
             let image = NSImage(data: data) {
            map[rel] = image
          }
        }
      }
      return map
    }.value
    guard !Task.isCancelled else { return }
    filmstripImages = loaded
  }

  var hasUnsavedDraft: Bool { saved != nil && saved != nle }

  func notify(_ message: String, tone: ToastTone = .info, duration seconds: Double? = nil) {
    let trimmed = message.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else { return }
    let item = ToastItem(message: trimmed, tone: tone)
    toast = item
    toastTask?.cancel()
    let delay = seconds ?? (tone == .error ? 5.0 : 2.8)
    toastTask = Task { [weak self] in
      try? await Task.sleep(for: .seconds(delay))
      guard !Task.isCancelled, let self, self.toast?.id == item.id else { return }
      self.toast = nil
    }
  }

  func dismissToast() {
    toastTask?.cancel()
    toast = nil
  }

  func perform(_ action: @escaping @MainActor () async throws -> Void) {
    Task {
      do { try await action() } catch {
        status = error.localizedDescription
        notify(error.localizedDescription, tone: .error)
      }
    }
  }

  func load(_ manager: EngineProcessManager) async {
    loadingEdit = true
    status = ""
    base = manager.baseURL
    api = EngineAPIClient(baseURL: base)
    do {
      detail = try await api.get(route)
      agent = detail["edit"]["agent"].string
      modelID = detail["edit"]["modelId"].string
      run = detail["activeRun"]
      if run != .null { lastSteps = run["steps"] }
      nle = try await api.fetchNLE(id: id)
      try Task.checkCancellation()
      history.clear()
      lastCommittedNLE = nle
      saved = nle
      loadingEdit = false
      live = !entry.isEmpty
      status = ""
      observe()
      rebuild()
      manager.onSSEEvent = { [weak self] type, data in
        guard let self, let message = try? JSONDecoder().decode(JSON.self, from: data),
          message["editId"].string == self.id
        else { return }
        if type == "chat" {
          // the chat log lives in detail["chat"]; append live entries until the next full reload replaces it
          self.detail["chat"] = .array(self.detail["chat"].array + [message["payload"]["entry"]])
        }
        if type == "run" {
          self.run = message["payload"]["active"]
          if self.run != .null { self.lastSteps = self.run["steps"] }
        }
        if type == "run" && self.run == .null {
          self.perform {
            let wasEmpty = self.entry.isEmpty
            self.detail = try await self.api.get(self.route)
            if wasEmpty && !self.entry.isEmpty { self.live = true }
            if self.nle.videoClips.isEmpty {
              let seeded = try await self.api.fetchNLE(id: self.id)
              if !seeded.videoClips.isEmpty {
                self.history.clear()
                self.lastCommittedNLE = seeded
                self.saved = seeded
                self.nle = seeded
              }
            }
            self.rebuild()
            self.refresh += 1
          }
        }
      }
      loadingEffects = true
      defer { loadingEffects = false }
      effects = try await api.fetchSFXCatalog()
    } catch {
      loadingEdit = false
      if !Task.isCancelled { status = error.localizedDescription }
    }
  }

  func close() {
    pause()
    audition.pause()
    if recording { _ = mic.stopRecording() }
    fullscreen.dismiss()
    if let observer {
      player.removeTimeObserver(observer)
      self.observer = nil
    }
    builder?.cancel()
    toastTask?.cancel()
  }

  private func isContinuousSliderEdit(from prev: NLEState, to next: NLEState) -> Bool {
    guard prev.aspectRatio == next.aspectRatio,
      prev.autoDuckMusic == next.autoDuckMusic,
      prev.videoClips == next.videoClips
    else { return false }
    func sameStructure(_ a: [NLEClip], _ b: [NLEClip]) -> Bool {
      guard a.count == b.count else { return false }
      return zip(a, b).allSatisfy { x, y in
        x.id == y.id && x.source == y.source && x.sourceIn == y.sourceIn
          && x.sourceOut == y.sourceOut && x.timelineStart == y.timelineStart
          && x.muted == y.muted
      }
    }
    return sameStructure(prev.voiceClips, next.voiceClips)
      && sameStructure(prev.musicClips, next.musicClips)
      && sameStructure(prev.sfxClips, next.sfxClips)
  }

  func changed() {
    guard saved != nil else { return }
    for lane in Lane.allCases {
      for clip in nle[keyPath: lane.path] {
        sourceLengths[clip.source] = max(sourceLengths[clip.source] ?? 0, clip.sourceOut)
      }
    }
    if let prev = lastCommittedNLE, prev != nle {
      let now = Date()
      let coalesce = isContinuousSliderEdit(from: prev, to: nle)
        && now.timeIntervalSince(lastContinuousEditAt) < 0.6
      if !coalesce {
        history.record(prev)
      }
      if isContinuousSliderEdit(from: prev, to: nle) {
        lastContinuousEditAt = now
      } else {
        lastContinuousEditAt = .distantPast
      }
      lastCommittedNLE = nle
    }
    rebuild()
  }

  func saveDraft(onSaved: (@MainActor () -> Void)? = nil) {
    guard saved != nil else { return }
    guard hasUnsavedDraft else {
      notify("All changes are already saved", tone: .info)
      onSaved?()
      return
    }
    guard !savingDraft else { return }
    savingDraft = true
    perform { [self] in
      defer { savingDraft = false }
      try await persist()
      notify("Saved timeline", tone: .success)
      onSaved?()
    }
  }

  func discardDraft() {
    guard let saved else { return }
    history.clear()
    lastCommittedNLE = saved
    nle = saved
    selected = nil
    seek(min(time, duration), clear: false)
    notify("Reverted to last saved version", tone: .info)
  }

  func undo() {
    guard let previous = history.undo(current: nle) else {
      notify("Nothing to undo", tone: .info)
      return
    }
    lastCommittedNLE = previous
    nle = previous
    if let sel = selected, !nle[keyPath: lane.path].contains(where: { $0.id == sel }) {
      selected = nil
    }
    seek(min(time, duration), clear: false)
    notify("Undid last change", tone: .info)
  }

  func redo() {
    guard let next = history.redo(current: nle) else {
      notify("Nothing to redo", tone: .info)
      return
    }
    lastCommittedNLE = next
    nle = next
    if let sel = selected, !nle[keyPath: lane.path].contains(where: { $0.id == sel }) {
      selected = nil
    }
    seek(min(time, duration), clear: false)
    notify("Redid change", tone: .info)
  }

  // Serialize writes so a slow PUT cannot replace a newer edit.
  func persist() async throws {
    let previous = pending
    let snapshot = nle
    let write = Task {
      _ = await previous?.result
      guard snapshot != saved else { return }
      _ = try await api.saveNLE(id: id, state: snapshot)
      saved = snapshot
    }
    pending = write
    try await write.value
  }

  private func observe() {
    observer = player.addPeriodicTimeObserver(
      forInterval: CMTime(value: 1, timescale: 30), queue: .main
    ) { [weak self] stamp in
      MainActor.assumeIsolated {
        guard let self, self.playing, stamp.isNumeric else { return }
        self.time = min(self.duration, max(0, stamp.seconds))
        if self.time >= self.duration - 0.002 { self.pause() }
      }
    }
  }

  func rebuild() {
    builder?.cancel()
    preparingPreview = player.currentItem == nil
    builder = Task {
      defer { if !Task.isCancelled { preparingPreview = false } }
      do {
        try await Task.sleep(for: .milliseconds(90))
        var preview = nle
        if !live && detail["edit"]["activeVersion"].string == "Raw",
          let raw = detail["videos"].array.first(where: { video in video["kind"].string == "raw" })
        {
          for i in preview.videoClips.indices { preview.videoClips[i].source = raw["path"].string }
        }
        let item = try await NativeAVBuilder.buildPlayerItem(
          projectDir: directory, nle: preview, includeVideoTrack: !live)
        try Task.checkCancellation()
        playbackError = ""
        player.replaceCurrentItem(with: item)
        seek(time, clear: false)
        if playing { player.rate = speed }
      } catch {
        if !Task.isCancelled {
          playbackError = error.localizedDescription
          notify(error.localizedDescription, tone: .error)
        }
      }
    }
  }

  func seek(_ t: Double, clear: Bool = true) {
    time = max(0, min(t, duration))
    if clear { marks = [] }
    player.seek(
      to: CMTime(seconds: time, preferredTimescale: 600), toleranceBefore: .zero,
      toleranceAfter: .zero)
  }
  func pause() {
    player.pause()
    playing = false
  }
  func togglePlay() {
    if playing {
      pause()
      return
    }
    if time >= duration - 0.01 { seek(0) }
    marks = []
    drawing = false
    playing = true
    player.rate = speed
  }

  func command(_ name: String) {
    switch name {
    case "play": togglePlay()
    case "circle":
      pause()
      drawing.toggle()
      inspector = "Chat"
    case "split": splitAtPlayhead()
    case "copy": copySelectedClip()
    case "paste": pasteFromClipboard()
    case "duplicate": duplicateSelectedClip()
    case "undo": undo()
    case "redo": redo()
    case "save": saveDraft()
    case "delete": deleteSelectedClip()
    case "fullscreen": fullscreen.toggle(self)
    case "zoomIn": zoom = TimelineZoom.stepIn(from: zoom)
    case "zoomOut": zoom = TimelineZoom.stepOut(from: zoom)
    case "zoomFit": zoom = TimelineZoom.minZoom
    default: break
    }
  }
  func splitAtPlayhead() {
    let success: Bool
    if lane != .video, let selected {
      success = nle[keyPath: lane.path].split(id: selected, at: time)
    } else {
      success = nle.splitVideoClip(at: time)
      selected = nle.timelineToSourceTime(time)?.clip.id
    }
    if success {
      notify("Split clip at \(TimelineZoom.formatRulerTime(time, showMilliseconds: true))", tone: .info)
    } else {
      notify("Leave at least 0.10 s on each side of the cut.", tone: .error)
    }
  }
  var canCopyClip: Bool {
    selected != nil || nle.timelineToSourceTime(min(time, max(0, duration - 0.0001))) != nil
  }

  func copyClip(id: String, lane targetLane: Lane) {
    guard let item = nle.copyClip(lane: targetLane.clipboardLane, id: id) else {
      notify("Select a clip on the timeline to copy.", tone: .info)
      return
    }
    selected = id
    lane = targetLane
    clipboard = item
    notify("Copied \(targetLane.rawValue.lowercased()) clip (\(String(format: "%.2fs", item.clip.duration)))", tone: .success)
  }

  func copySelectedClip() {
    if let selected {
      copyClip(id: selected, lane: lane)
      return
    }
    if let clip = nle.timelineToSourceTime(min(time, max(0, duration - 0.0001)))?.clip {
      copyClip(id: clip.id, lane: .video)
      return
    }
    notify("Select a clip on the timeline to copy.", tone: .info)
  }

  func pasteFromClipboard(at targetTime: Double? = nil) {
    guard let item = clipboard else {
      notify("Nothing copied yet.", tone: .info)
      return
    }
    let at = max(0, targetTime ?? time)
    let pasted = nle.pasteClip(item, at: at, ripple: ripple)
    let targetLane = Lane(item.lane)
    lane = targetLane
    selected = pasted.id
    seek(min(duration, pasted.timelineEnd), clear: false)
    notify("Pasted \(targetLane.rawValue.lowercased()) clip at \(TimelineZoom.formatRulerTime(pasted.timelineStart, showMilliseconds: true))", tone: .success)
  }

  func duplicateClip(id: String, lane targetLane: Lane) {
    guard let item = nle.copyClip(lane: targetLane.clipboardLane, id: id) else { return }
    clipboard = item
    pasteFromClipboard(at: item.clip.timelineEnd)
  }

  func duplicateSelectedClip() {
    if let selected {
      duplicateClip(id: selected, lane: lane)
      return
    }
    if let clip = nle.timelineToSourceTime(min(time, max(0, duration - 0.0001)))?.clip {
      duplicateClip(id: clip.id, lane: .video)
      return
    }
    notify("Select a clip on the timeline to duplicate.", tone: .info)
  }

  func deleteSelectedClip() {
    guard let selected else { return }
    if lane == .video && nle.videoClips.count == 1 {
      notify("Keep at least one video segment.", tone: .error)
      return
    }
    let deletedLane = lane
    if lane == .video {
      nle.deleteVideoClip(id: selected, ripple: ripple)
    } else {
      nle[keyPath: lane.path].delete(id: selected, ripple: ripple)
    }
    self.selected = nil
    lane = .video
    notify("Deleted \(deletedLane.rawValue.lowercased()) clip", tone: .info)
  }
  func trim(_ clip: NLEClip, lane: Lane, start: Bool, delta: Double) {
    let limit = max(clip.sourceOut, sourceLengths[clip.source] ?? 0)
    if lane == .video {
      nle.trimVideoClip(
        id: clip.id, inDelta: start ? delta : 0, outDelta: start ? 0 : delta,
        maxSourceDuration: max(limit, timeline["duration"].double))
    } else {
      nle[keyPath: lane.path].trim(
        id: clip.id, inDelta: start ? delta : 0, outDelta: start ? 0 : delta,
        maxSourceDuration: limit)
    }
  }

  func importAudioFile(kind: String) {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.audio]
    if panel.runModal() == .OK, let url = panel.url { upload(url, kind: kind, at: time) }
  }
  private func upload(_ url: URL, kind: String, at start: Double) {
    guard uploading == nil else { return }
    uploading = kind
    perform { [self] in
      defer { uploading = nil }
      let audio = try await api.uploadEditAudio(id: id, kind: kind, fileURL: url)
      let clip = NLEClip(
        source: audio.relPath, sourceOut: audio.duration, timelineStart: start,
        waveform: audio.waveform)
      if kind == "voice" { nle.voiceClips.append(clip) } else { nle.musicClips.append(clip) }
      inspector = "Edit"
    }
  }
  func recordOrStopMic() {
    if recording {
      recording = false
      if let url = mic.stopRecording() { upload(url, kind: "voice", at: recordStart) }
    } else {
      perform { [self] in
        guard await AVCaptureDevice.requestAccess(for: .audio) else {
          notify("Allow the microphone in System Settings.", tone: .error)
          return
        }
        recordStart = time
        _ = try mic.startRecording(in: directory.appending(path: "work/recordings"))
        recording = true
      }
    }
  }
  func previewAndDropSFX(_ effect: SFXItem, drop: Bool) {
    let url = base.appending(path: "api/studio/sfx-file").appending(component: effect.filename)
    audition.pause()
    if !drop {
      audition.replaceCurrentItem(with: AVPlayerItem(url: url))
      audition.play()
      return
    }
    let start = time
    perform { [self] in
      let length = try await AVURLAsset(url: url).load(.duration).seconds
      guard length.isFinite && length > 0 else {
        notify("Unable to read effect duration.", tone: .error)
        return
      }
      nle.sfxClips.append(
        NLEClip(source: "sfx/" + effect.filename, sourceOut: length, timelineStart: start))
    }
  }
  func transcribe() {
    guard !transcribing else { return }
    transcribing = true
    perform { [self] in
      defer { transcribing = false }
      try await persist()
      let result = try await api.post(route + "/transcribe")
      detail = try await api.get(route)
      notify("Transcribed \(result["wordCount"].int) words", tone: .success)
    }
  }

  func updateCaption(
    id captionId: String, label: String, start: Double?, duration: Double?,
    onSuccess: @escaping @MainActor () -> Void = {}
  ) {
    let trimmed = label.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !savingCaption, !trimmed.isEmpty else { return }
    savingCaption = true
    perform { [self] in
      defer { savingCaption = false }
      let response = try await api.updateCaption(
        id: id, captionId: captionId, label: trimmed, start: start, duration: duration)
      if response["timeline"] != .null {
        detail["timeline"] = response["timeline"]
      } else {
        detail = try await api.get(route)
      }
      refresh += 1
      status = ""
      notify("Caption updated", tone: .success)
      onSuccess()
    }
  }

  func deleteCaption(id captionId: String, onSuccess: @escaping @MainActor () -> Void = {}) {
    guard !savingCaption else { return }
    savingCaption = true
    perform { [self] in
      defer { savingCaption = false }
      let response = try await api.deleteCaption(id: id, captionId: captionId)
      if response["timeline"] != .null {
        detail["timeline"] = response["timeline"]
      } else {
        detail = try await api.get(route)
      }
      refresh += 1
      status = ""
      notify("Caption deleted", tone: .info)
      onSuccess()
    }
  }

  func sendNote(stopAndSend: Bool) {
    guard !sending, !note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
    pause()
    sending = true
    perform { [self] in
      defer { sending = false }
      var payload: [String: JSON] = [
        "text": .string(note), "agent": .string(agent), "modelId": .string(modelID),
        "time": .number(time),
        "source": .string(live ? "live" : "rendered"), "stopAndSend": .bool(stopAndSend),
      ]
      if live {
        payload["entry"] = .string(entry)
        if let sourceTime { payload["sourceTime"] = .number(sourceTime) }
      }
      let aspect = nle.aspectRatio
      if let region = CircleGeometry.boundingRegion(
        strokes: marks, compWidth: aspect.width, compHeight: aspect.height)
      {
        payload["region"] = try JSON.encode(region)
        payload["marks"] = try JSON.encode(marks)
        if live {
          let x = (Double(region.x) + Double(region.w) / 2) / Double(region.fw)
          let y = (Double(region.y) + Double(region.h) / 2) / Double(region.fh)
          payload["inside"] = .array(
            try await activeBridge.inspectElementsAt(normX: x, normY: y).map(JSON.string))
        } else if let item = player.currentItem,
          let picture = try await NativeVideoStage.picture(
            item, size: CGSize(width: aspect.width, height: aspect.height), fit: aspect.fitMode,
            marks: marks)
        {
          payload["picture"] = .string(picture)
        }
      }
      _ = try await api.post(route + "/note", .object(payload))
      note = ""
      marks = []
      drawing = false
      detail = try await api.get(route)
    }
  }
  func exportDual() {
    guard !exporting else { return }
    exporting = true
    perform { [self] in
      defer { exporting = false }
      try await persist()
      _ = try await api.post(route + "/export")
      for i in nle.videoClips.indices
      where nle.videoClips[i].source == ".final-phase-lite/clock.mp4" {
        nle.videoClips[i].source = "out/render.mp4"
      }
      detail = try await api.get(route)
      notify("Exported final.mp4 and final-wa.mp4", tone: .success)
      NSWorkspace.shared.activateFileViewerSelecting([directory.appending(path: "out/final.mp4")])
    }
  }
  func approveEdit() {
    guard !approving else { return }
    approving = true
    perform { [self] in
      defer { approving = false }
      try await persist()
      _ = try await api.patch(route, ["status": "approved"])
      detail = try await api.get(route)
      notify("Approved", tone: .success)
    }
  }

  /// Steps to list: the live run's, or the last finished run's.
  var shownSteps: [JSON] { (run != .null ? run["steps"] : lastSteps).array }
  var canContinue: Bool { run == .null && detail["canContinue"].bool }
  /// The saved chat: notes, agent step blocks and replies, oldest first.
  var chatItems: [ChatItem] { ChatTimeline.items(detail["chat"].array) }

  func rename(to title: String) {
    perform { [self] in
      _ = try await api.renameEdit(id: id, title: title)
      detail["edit"]["title"] = .string(title)
      status = ""
    }
  }

  func continueAgent() {
    guard !continuing else { return }
    continuing = true
    perform { [self] in
      defer { continuing = false }
      _ = try await api.continueRun(id: id)
      detail = try await api.get(route)
      run = detail["activeRun"]
      status = ""
    }
  }
}
