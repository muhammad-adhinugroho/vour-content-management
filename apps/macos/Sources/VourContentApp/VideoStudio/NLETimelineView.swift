import SwiftUI
import VourContentCore

struct NLETimelineView: View {
  @Bindable var studio: VideoStudioViewModel
  @State private var voice = false
  @State private var music = false
  @State private var search = ""
  @State private var editingCaptionId: String?
  @State private var pinchBaseZoom: Double?
  @State private var scrollPos = ScrollPosition(edge: .leading)
  @State private var viewportWidth: Double = 600
  @State private var scrollOffsetX: Double = 0
  private let rows = ["Time", "Video", "Scenes", "Captions", "Voice", "Music & SFX", "Notes"]
  private let heights: [Double] = [22, 44, 22, 26, 30, 40, 20]

  var body: some View {
    VStack(spacing: 8) {
      transport
      HStack(spacing: 6) {
        VStack(alignment: .leading, spacing: 3) {
          ForEach(rows.indices, id: \.self) { i in
            HStack(spacing: 4) {
              Text(rows[i])
              if (i == 3 && (studio.transcribing || studio.savingCaption))
                || (i == 4 && studio.uploading == "voice")
                || (i == 5 && studio.uploading == "music")
              {
                ProgressView().controlSize(.mini).accessibilityLabel("Processing " + rows[i])
              }
            }.frame(height: heights[i])
          }
        }.foregroundStyle(.secondary).font(.caption)
        GeometryReader { proxy in
          let viewW = max(1, proxy.size.width)
          let width = max(viewW, viewW * studio.zoom)
          let scale = width / studio.duration
          let visibleRange = scrollOffsetX...(scrollOffsetX + viewW)
          ScrollView(.horizontal) {
            VStack(spacing: 3) {
              ruler(width, scale)
              lane(.video, scale, height: 44, visibleRange: visibleRange)
              blocks("scenes", scale, height: 22)
              captionsLane(scale)
              lane(.voice, scale, height: 30, visibleRange: visibleRange)
              VStack(spacing: 0) {
                lane(.music, scale, height: 20, visibleRange: visibleRange)
                lane(.sfx, scale, height: 20, visibleRange: visibleRange)
              }
              ZStack(alignment: .leading) {
                Color.primary.opacity(0.04)
                ForEach(studio.timeline["notes"].array, id: \.self) { note in
                  Button {
                    studio.pause()
                    studio.seek(note["time"].double)
                    studio.marks = (try? note["marks"].decode([[[Double]]].self)) ?? []
                  } label: {
                    Image(systemName: "pin.fill")
                  }
                  .help(note["text"].string).offset(x: note["time"].double * scale)
                }
              }.frame(height: 20)
            }
            .frame(width: width)
            .overlay(alignment: .leading) {
              Rectangle().fill(Color.primary).frame(width: 1.5)
                .offset(x: studio.time * scale)
                .allowsHitTesting(false)
            }.clipped()
          }
          .scrollPosition($scrollPos)
          .onScrollGeometryChange(for: Double.self) { geo in
            Double(max(0, geo.contentOffset.x))
          } action: { _, newX in
            scrollOffsetX = newX
          }
          .simultaneousGesture(
            MagnifyGesture()
              .onChanged { value in
                let base = pinchBaseZoom ?? studio.zoom
                if pinchBaseZoom == nil { pinchBaseZoom = base }
                studio.zoom = TimelineZoom.clamp(base * value.magnification)
              }
              .onEnded { _ in
                pinchBaseZoom = nil
              }
          )
          .onAppear { viewportWidth = viewW }
          .onChange(of: proxy.size.width) { _, newW in
            viewportWidth = max(1, newW)
          }
          .onChange(of: studio.zoom) { _, newZoom in
            let newWidth = max(viewportWidth, viewportWidth * newZoom)
            let newScale = newWidth / studio.duration
            let targetX = max(0, min(newWidth - viewportWidth, studio.time * newScale - viewportWidth * 0.5))
            scrollOffsetX = targetX
            scrollPos.scrollTo(x: targetX)
          }
        }.frame(height: 232)
      }
    }.buttonStyle(VCMPressableButtonStyle()).monospacedDigit()
      .task(id: studio.filmstripLoadKey) { await studio.loadFilmstripImages() }
  }

  private func ruler(_ width: Double, _ scale: Double) -> some View {
    let spec = TimelineZoom.rulerSpec(pixelsPerSecond: scale)
    let duration = studio.duration
    return Canvas { context, size in
      let minorSpacing = spec.minorStep * scale
      if minorSpacing >= 4 {
        let minorCount = min(20_000, Int(floor(duration / spec.minorStep)))
        var minorPath = Path()
        for i in 0...minorCount {
          let x = Double(i) * spec.minorStep * scale
          if x > size.width { break }
          minorPath.move(to: CGPoint(x: x, y: size.height - 5))
          minorPath.addLine(to: CGPoint(x: x, y: size.height))
        }
        context.stroke(minorPath, with: .color(.primary.opacity(0.24)), lineWidth: 1)
      }

      let majorCount = min(6_000, Int(floor(duration / spec.majorStep)))
      var majorPath = Path()
      var lastLabelRight: Double = -100
      for i in 0...majorCount {
        let t = Double(i) * spec.majorStep
        let x = t * scale
        if x > size.width { break }
        majorPath.move(to: CGPoint(x: x, y: size.height - 10))
        majorPath.addLine(to: CGPoint(x: x, y: size.height))
        if x >= lastLabelRight + 6 {
          let label = TimelineZoom.formatRulerTime(t, showMilliseconds: spec.showMilliseconds)
          let text = Text(label)
            .font(.system(size: 9.5, weight: .medium).monospacedDigit())
            .foregroundStyle(.secondary)
          context.draw(text, at: CGPoint(x: x + 3, y: 1), anchor: .topLeading)
          lastLabelRight = x + (spec.showMilliseconds ? 54 : 36)
        }
      }
      context.stroke(majorPath, with: .color(.primary.opacity(0.55)), lineWidth: 1)
    }
    .frame(width: width, height: 22)
    .contentShape(Rectangle())
    .gesture(
      DragGesture(minimumDistance: 0).onChanged { value in
        studio.seek(value.location.x / scale)
      }
    )
  }

  private func blocks(_ key: String, _ scale: Double, height: Double = 20) -> some View {
    ZStack(alignment: .leading) {
      Color.primary.opacity(0.04)
      ForEach(studio.blocks(key), id: \.self) { block in
        let start = block["start"].double
        Button {
          studio.seek(start)
        } label: {
          Text(block["label"].string).font(.caption2).lineLimit(1)
            .padding(.horizontal, 4)
            .frame(width: max(2, block["duration"].double * scale - 1), height: height)
            .background(.primary.opacity(0.12), in: DeskUI.clip)
        }.help(block["label"].string).offset(x: start * scale)
      }
    }.frame(height: height)
  }

  private func captionsLane(_ scale: Double) -> some View {
    let items = studio.blocks("captions")
    return ZStack(alignment: .leading) {
      Color.primary.opacity(0.04)
        .onTapGesture { point in
          NSApp.keyWindow?.makeFirstResponder(nil)
          studio.selectedCaptionId = nil
          studio.seek(point.x / scale)
        }
        .contextMenu {
          if let item = studio.clipboard {
            Button {
              studio.pasteFromClipboard()
            } label: {
              Label("Paste \(item.label) at Playhead", systemImage: "doc.on.clipboard")
            }
          }
        }
      ForEach(Array(items.enumerated()), id: \.offset) { idx, block in
        let rawId = block["id"].string
        let captionId = rawId.isEmpty ? "cap-idx-\(idx)" : rawId
        CaptionLaneBlock(
          studio: studio,
          captionId: captionId,
          editable: !rawId.isEmpty,
          label: block["label"].string,
          start: block["start"].double,
          duration: block["duration"].double,
          sourceOffset: block["_sourceOffset"].double,
          scale: scale,
          editingCaptionId: $editingCaptionId
        )
        .zIndex(studio.selectedCaptionId == captionId ? 1 : 0)
      }
    }.frame(height: 26)
  }

  private func lane(
    _ lane: Lane, _ scale: Double, height: Double, visibleRange: ClosedRange<Double>
  ) -> some View {
    ZStack(alignment: .leading) {
      Color.primary.opacity(0.04)
        .onTapGesture { point in
          NSApp.keyWindow?.makeFirstResponder(nil)
          studio.seek(point.x / scale)
        }
        .contextMenu {
          if let item = studio.clipboard {
            Button {
              studio.pasteFromClipboard()
            } label: {
              Label("Paste \(item.label) at Playhead", systemImage: "doc.on.clipboard")
            }
          }
        }
      ForEach(studio.nle[keyPath: lane.path]) { clip in
        TimelineSegment(
          studio: studio, clip: clip, lane: lane, scale: scale, height: height,
          visibleRange: visibleRange
        )
        .zIndex(studio.selected == clip.id && studio.lane == lane ? 1 : 0)
        .offset(x: clip.timelineStart * scale)
      }
    }.frame(width: studio.duration * scale, height: height, alignment: .leading).clipped()
  }

  private func icon(_ symbol: String, _ help: String, _ command: String) -> some View {
    Button {
      studio.command(command)
    } label: {
      Image(systemName: symbol).frame(width: 21, height: 24)
    }.help(help)
  }

  private var transport: some View {
    ViewThatFits(in: .horizontal) {
      HStack(spacing: DeskUI.gap) {
        playback
        Divider().frame(height: 16)
        tools
      }.fixedSize()
      VStack(spacing: DeskUI.compact) {
        playback
        tools
      }
    }.font(.callout).frame(maxWidth: .infinity)
  }

  private var playback: some View {
    HStack(spacing: DeskUI.compact) {
      Button {
        studio.seek(studio.time - 1 / max(1, studio.timeline["fps"].double))
      } label: {
        Image(systemName: "backward.frame")
      }
      icon(studio.playing ? "pause.fill" : "play.fill", "Play or pause", "play")
      Button {
        studio.seek(studio.time + 1 / max(1, studio.timeline["fps"].double))
      } label: {
        Image(systemName: "forward.frame")
      }
      Text(studio.clock).font(.caption)
      Divider().frame(height: 16)
      icon("arrow.uturn.backward", "Undo (⌘Z)", "undo").disabled(!studio.canUndo)
      icon("arrow.uturn.forward", "Redo (⇧⌘Z)", "redo").disabled(!studio.canRedo)
      Divider().frame(height: 16)
      icon("scissors", "Split (⌘B)", "split")
      icon("doc.on.doc", "Copy selected clip or caption (⌘C)", "copy").disabled(!studio.canCopyClip)
      icon(
        "doc.on.clipboard",
        studio.clipboard.map { "Paste \($0.label) at playhead (⌘V)" }
          ?? "Paste at playhead (⌘V)",
        "paste"
      ).disabled(studio.clipboard == nil)
      icon("trash", "Delete selected clip or caption", "delete")
        .disabled(studio.selected == nil && studio.selectedCaptionId == nil)
      Toggle("Ripple", isOn: $studio.ripple)
    }.frame(height: 24)
  }

  private var tools: some View {
    HStack(spacing: DeskUI.compact) {
      Button {
        voice.toggle()
      } label: {
        Label(studio.recording ? "Recording" : "Voice", systemImage: "mic")
          .foregroundStyle(studio.recording ? VCMTheme.dark.mark : Color.primary)
      }.deskPopover(isPresented: $voice) { voicePanel }
      Button("Music & SFX") { music.toggle() }.deskPopover(isPresented: $music) { musicPanel }
      icon(studio.drawing ? "circle.inset.filled" : "circle", "Circle (C)", "circle")
      Button(String(format: "%.1f×", studio.speed)) {
        studio.speed = studio.speed == 1 ? 1.5 : studio.speed == 1.5 ? 2 : 1
        if studio.playing { studio.player.rate = studio.speed }
      }
      Button {
        studio.muted.toggle()
        studio.player.isMuted = studio.muted
      } label: {
        Image(systemName: studio.muted ? "speaker.slash" : "speaker.wave.2")
      }
      icon("minus.magnifyingglass", "Stretch in (⌘-)", "zoomOut")
      Slider(
        value: Binding(
          get: { TimelineZoom.zoomToSlider(studio.zoom) },
          set: { value in studio.zoom = TimelineZoom.sliderToZoom(value) }
        ),
        in: 0...1
      )
      .controlSize(.mini)
      .frame(width: 84)
      .help("Stretch timeline out or in (pinch on trackpad)")
      icon("plus.magnifyingglass", "Stretch out (⌘+)", "zoomIn")
      Button(zoomLabel) {
        studio.command("zoomFit")
      }
      .font(.caption)
      .frame(minWidth: 34)
      .help("Fit full timeline (⌘0)")
    }.frame(height: 24)
  }

  private var zoomLabel: String {
    studio.zoom >= 10
      ? "\(Int(studio.zoom.rounded()))×"
      : String(format: "%.1f×", studio.zoom)
  }

  private var voicePanel: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      Button("Import voice file…") { studio.importAudioFile(kind: "voice") }.disabled(
        studio.uploading != nil)
      Button(studio.recording ? "Stop recording" : "Record from Mac mic") {
        studio.recordOrStopMic()
      }.disabled(studio.uploading != nil)
      if studio.recording { ProgressView(value: studio.mic.level).tint(VCMTheme.dark.mark) }
      Button("Transcribe captions") {
        studio.transcribe()
        voice = false
      }.disabled(studio.transcribing)
    }.controlSize(.small).padding(DeskUI.panel).frame(width: 240)
  }

  private var musicPanel: some View {
    VStack(alignment: .leading, spacing: 12) {
      Button("Import music…") { studio.importAudioFile(kind: "music") }.disabled(
        studio.uploading != nil)
      Toggle("Duck music under voice", isOn: $studio.nle.autoDuckMusic)
      if studio.loadingEffects {
        LoadingPlaceholder(label: "Loading sound effects") {
          SkeletonBar(height: DeskUI.controlHeight)
        }
      } else {
        TextField("Search \(studio.effects.count) sound effects", text: $search).studioTextField()
      }
      ScrollView {
        LazyVStack {
          ForEach(
            studio.effects.filter { item in
              search.isEmpty || item.name.localizedCaseInsensitiveContains(search)
            }
          ) { item in
            HStack {
              Button {
                studio.previewAndDropSFX(item, drop: false)
              } label: {
                Image(systemName: "play.fill")
              }
              Text(item.name).lineLimit(1)
              Spacer()
              Button("+ Drop") { studio.previewAndDropSFX(item, drop: true) }
            }
          }
        }
      }
    }.controlSize(.small).padding(DeskUI.panel).frame(
      width: 360, height: 400
    )
    .onDisappear { studio.audition.pause() }
  }
}

private struct TimelineSegment: View {
  @Bindable var studio: VideoStudioViewModel
  let clip: NLEClip
  let lane: Lane
  let scale, height: Double
  let visibleRange: ClosedRange<Double>
  @State private var shift = 0.0
  private var width: Double {
    max(3, min(clip.duration, studio.duration - clip.timelineStart) * scale - 1)
  }

  var body: some View {
    ZStack(alignment: .leading) {
      Rectangle().fill(.primary.opacity(clip.muted ? 0.04 : 0.14))
      if lane == .video {
        videoFilmstrip
      } else {
        waveform
        Text(
          lane == .voice ? "\(Int(clip.gain*100))%" : (clip.source as NSString).lastPathComponent
        )
        .font(.caption2).lineLimit(1)
        .frame(maxWidth: .infinity)
      }
    }.frame(width: width, height: height).clipShape(DeskUI.clip)
      .overlay(
        DeskUI.clip.strokeBorder(
          .primary.opacity(studio.selected == clip.id ? 1 : 0.18))
      )
      .contentShape(Rectangle())
      .onTapGesture { point in
        NSApp.keyWindow?.makeFirstResponder(nil)
        studio.selectedCaptionId = nil
        studio.selected = clip.id
        studio.lane = lane
        studio.seek(clip.timelineStart + point.x / scale)
      }
      .contextMenu {
        Button {
          studio.copyClip(id: clip.id, lane: lane)
        } label: {
          Label("Copy \(lane.rawValue) clip", systemImage: "doc.on.doc")
        }
        Button {
          studio.duplicateClip(id: clip.id, lane: lane)
        } label: {
          Label("Duplicate \(lane.rawValue) clip", systemImage: "plus.square.on.square")
        }
        if let item = studio.clipboard {
          Button {
            studio.pasteFromClipboard()
          } label: {
            Label("Paste \(item.label) at Playhead", systemImage: "doc.on.clipboard")
          }
        }
        Divider()
        Button {
          studio.selected = clip.id
          studio.lane = lane
          studio.splitAtPlayhead()
        } label: {
          Label("Split at Playhead", systemImage: "scissors")
        }
        Button(role: .destructive) {
          studio.selected = clip.id
          studio.lane = lane
          studio.deleteSelectedClip()
        } label: {
          Label("Delete", systemImage: "trash")
        }
      }
      .gesture(
        DragGesture().onChanged { value in
          if lane != .video { shift = value.translation.width }
        }.onEnded { _ in
          defer { shift = 0 }
          guard lane != .video,
            let i = studio.nle[keyPath: lane.path].firstIndex(where: { item in item.id == clip.id })
          else { return }
          studio.nle[keyPath: lane.path][i].timelineStart = min(
            studio.duration, max(0, clip.timelineStart + shift / scale))
        }
      )
      .overlay(alignment: .leading) { handle(true) }
      .overlay(alignment: .trailing) { handle(false) }
      .offset(x: shift)
  }

  @ViewBuilder private var videoFilmstrip: some View {
    let paths = studio.filmstripPaths
    let clipOriginX = clip.timelineStart * scale
    let localMinX = max(0, visibleRange.lowerBound - clipOriginX)
    let localMaxX = min(width, visibleRange.upperBound - clipOriginX)
    let layout = FilmstripLayout.visibleTiles(
      clipWidth: width,
      laneHeight: height,
      videoWidth: studio.timeline["width"].double,
      videoHeight: studio.timeline["height"].double,
      sourceIn: clip.sourceIn,
      sourceOut: clip.sourceOut,
      mediaDuration: max(0.1, studio.timeline["duration"].double),
      frameCount: paths.count,
      visibleMinX: localMinX,
      visibleMaxX: localMaxX
    )
    if let first = layout.tiles.first, let last = layout.tiles.last {
      let sliceOriginX = first.x
      let sliceWidth = max(1, min(width, last.x + last.width) - sliceOriginX)
      let images = studio.filmstripImages
      Canvas { context, size in
        var resolvedCache: [Int: (GraphicsContext.ResolvedImage, CGSize)] = [:]
        var seamPath = Path()
        for tile in layout.tiles {
          let localX = tile.x - sliceOriginX
          let tileRect = CGRect(x: localX, y: 0, width: tile.width, height: size.height)
          let pathKey = paths[tile.frameIndex]
          if let nsImage = images[pathKey] {
            let entry: (GraphicsContext.ResolvedImage, CGSize)
            if let cached = resolvedCache[tile.frameIndex] {
              entry = cached
            } else {
              let resolved = context.resolve(Image(nsImage: nsImage))
              let imgSize = nsImage.size
              entry = (resolved, imgSize)
              resolvedCache[tile.frameIndex] = entry
            }
            let imgW = max(1, entry.1.width)
            let imgH = max(1, entry.1.height)
            let fillScale = max(tileRect.width / imgW, tileRect.height / imgH)
            let drawW = imgW * fillScale
            let drawH = imgH * fillScale
            let drawRect = CGRect(
              x: tileRect.midX - drawW * 0.5,
              y: tileRect.midY - drawH * 0.5,
              width: drawW,
              height: drawH
            )
            context.drawLayer { layer in
              layer.clip(to: Path(tileRect))
              layer.draw(entry.0, in: drawRect)
            }
          }
          if tile.index > 0 {
            seamPath.move(to: CGPoint(x: localX, y: 0))
            seamPath.addLine(to: CGPoint(x: localX, y: size.height))
          }
        }
        context.stroke(seamPath, with: .color(.black.opacity(0.18)), lineWidth: 0.75)
      }
      .frame(width: sliceWidth, height: height)
      .offset(x: sliceOriginX)
      .allowsHitTesting(false)
    }
  }

  @ViewBuilder private func handle(_ start: Bool) -> some View {
    if width > 20 {
      Capsule().frame(width: 3, height: height * 0.68).padding(.horizontal, 3).contentShape(
        Rectangle()
      )
      .gesture(
        DragGesture().onEnded { value in
          studio.trim(clip, lane: lane, start: start, delta: value.translation.width / scale)
        })
    }
  }
  private var waveform: some View {
    let samples =
      clip.waveform.isEmpty && lane == .voice
      ? studio.timeline["waveform"].array.map(\.double) : clip.waveform
    return Canvas { context, size in
      var path = Path()
      for (i, sample) in samples.enumerated() {
        let x = Double(i) * size.width / Double(samples.count)
        let y = min(1, abs(sample)) * size.height / 2
        path.move(to: CGPoint(x: x, y: size.height / 2 - y))
        path.addLine(to: CGPoint(x: x, y: size.height / 2 + y))
      }
      context.stroke(path, with: .color(.primary.opacity(0.4)), lineWidth: 1.5)
      if lane == .music {
        var fade = Path()
        fade.move(to: CGPoint(x: 0, y: size.height))
        fade.addLine(to: CGPoint(x: clip.fadeIn * scale, y: 1))
        fade.addLine(to: CGPoint(x: size.width - clip.fadeOut * scale, y: 1))
        fade.addLine(to: CGPoint(x: size.width, y: size.height))
        context.stroke(fade, with: .color(.primary), lineWidth: 1)
      }
    }
  }
}

private struct CaptionLaneBlock: View {
  @Bindable var studio: VideoStudioViewModel
  let captionId: String
  let editable: Bool
  let label: String
  let start: Double
  let duration: Double
  let sourceOffset: Double
  let scale: Double
  @Binding var editingCaptionId: String?
  @State private var hovered = false

  private var blockWidth: Double { max(4, duration * scale - 1) }
  private var isSelected: Bool { studio.selectedCaptionId == captionId }
  private var isEditing: Bool { editingCaptionId == captionId }
  private var isActive: Bool { studio.time >= start && studio.time <= start + duration }

  private var popoverPresented: Binding<Bool> {
    Binding(
      get: { editingCaptionId == captionId },
      set: { open in
        if !open && editingCaptionId == captionId { editingCaptionId = nil }
      }
    )
  }

  private var helpText: String {
    let from = TimelineZoom.formatRulerTime(start, showMilliseconds: true)
    let to = TimelineZoom.formatRulerTime(start + duration, showMilliseconds: true)
    return editable
      ? "\(label) (\(from) to \(to)) · Click to select, click again to edit"
      : "\(label) (\(from) to \(to))"
  }

  var body: some View {
    Button {
      NSApp.keyWindow?.makeFirstResponder(nil)
      let wasSelected = studio.selectedCaptionId == captionId
      studio.selected = nil
      studio.selectedCaptionId = captionId
      studio.pause()
      studio.seek(start + min(duration * 0.35, 0.15))
      if editable && wasSelected {
        editingCaptionId = captionId
      }
    } label: {
      Text(label)
        .font(.system(size: 11, weight: isActive || isEditing || isSelected ? .semibold : .medium))
        .lineLimit(1)
        .truncationMode(.tail)
        .padding(.horizontal, blockWidth >= 24 ? 5 : 1)
        .frame(
          width: blockWidth, height: 26,
          alignment: blockWidth >= 54 ? .leading : .center
        )
        .background(
          .primary.opacity(isEditing || isSelected ? 0.24 : (isActive ? 0.19 : (hovered ? 0.16 : 0.12))),
          in: DeskUI.clip
        )
        .overlay(
          DeskUI.clip.strokeBorder(
            .primary.opacity(isEditing || isSelected ? 0.95 : (isActive ? 0.55 : (hovered ? 0.42 : 0.18))),
            lineWidth: isEditing || isSelected ? 1.25 : 1
          )
        )
    }
    .onHover { inside in hovered = inside }
    .help(helpText)
    .contextMenu {
      if editable {
        Button {
          studio.selected = nil
          studio.selectedCaptionId = captionId
          editingCaptionId = captionId
        } label: {
          Label("Edit caption", systemImage: "pencil")
        }
      }
      Button {
        studio.copyCaption(id: captionId, label: label, duration: duration)
      } label: {
        Label("Copy caption", systemImage: "doc.on.doc")
      }
      Button {
        studio.duplicateCaption(id: captionId, label: label, start: start, duration: duration)
      } label: {
        Label("Duplicate caption", systemImage: "plus.square.on.square")
      }
      if let item = studio.clipboard {
        Button {
          studio.pasteFromClipboard()
        } label: {
          Label("Paste \(item.label) at Playhead", systemImage: "doc.on.clipboard")
        }
      }
      if editable {
        Divider()
        Button(role: .destructive) {
          studio.deleteCaption(id: captionId)
        } label: {
          Label("Delete caption", systemImage: "trash")
        }
      }
    }
    .deskPopover(isPresented: popoverPresented) {
      CaptionEditorPopover(
        studio: studio,
        captionId: captionId,
        initialLabel: label,
        initialStart: start,
        initialDuration: duration,
        sourceOffset: sourceOffset,
        onDismiss: { editingCaptionId = nil }
      )
    }
    .offset(x: start * scale)
  }
}

private struct CaptionEditorPopover: View {
  @Bindable var studio: VideoStudioViewModel
  let captionId: String
  let initialLabel: String
  let initialStart: Double
  let initialDuration: Double
  let sourceOffset: Double
  let onDismiss: () -> Void

  @State private var text: String
  @State private var startValue: Double
  @State private var endValue: Double
  @State private var startText: String
  @State private var endText: String
  @FocusState private var textFocused: Bool

  init(
    studio: VideoStudioViewModel,
    captionId: String,
    initialLabel: String,
    initialStart: Double,
    initialDuration: Double,
    sourceOffset: Double,
    onDismiss: @escaping () -> Void
  ) {
    self.studio = studio
    self.captionId = captionId
    self.initialLabel = initialLabel
    self.initialStart = initialStart
    self.initialDuration = initialDuration
    self.sourceOffset = sourceOffset
    self.onDismiss = onDismiss
    let end = initialStart + max(0.05, initialDuration)
    _text = State(initialValue: initialLabel)
    _startValue = State(initialValue: initialStart)
    _endValue = State(initialValue: end)
    _startText = State(initialValue: String(format: "%.3f", initialStart))
    _endText = State(initialValue: String(format: "%.3f", end))
  }

  private var cleanedText: String {
    text.trimmingCharacters(in: .whitespacesAndNewlines)
  }

  private var parsedStart: Double {
    Double(startText.replacingOccurrences(of: ",", with: ".")) ?? startValue
  }

  private var parsedEnd: Double {
    Double(endText.replacingOccurrences(of: ",", with: ".")) ?? endValue
  }

  private var validTiming: Bool {
    parsedStart >= 0 && parsedEnd > parsedStart + 0.02
  }

  var body: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      HStack {
        Text("Edit caption").font(.system(size: 13, weight: .semibold))
        Spacer()
        Text(
          "\(TimelineZoom.formatRulerTime(max(0, parsedStart), showMilliseconds: true)) to \(TimelineZoom.formatRulerTime(max(0, parsedEnd), showMilliseconds: true))"
        )
        .font(.caption2)
        .foregroundStyle(.secondary)
        .monospacedDigit()
      }

      TextField("Caption text", text: $text)
        .studioTextField()
        .focused($textFocused)
        .onSubmit { save() }

      VStack(alignment: .leading, spacing: DeskUI.compact) {
        timingRow(title: "Start (s)", text: $startText, onNudge: { nudgeStart($0) })
        timingRow(title: "End (s)", text: $endText, onNudge: { nudgeEnd($0) })
      }

      Text("Changes update Live Edit right away.")
        .font(.caption2)
        .foregroundStyle(.secondary)

      HStack(spacing: DeskUI.compact) {
        Button {
          studio.deleteCaption(id: captionId) { onDismiss() }
        } label: {
          Label("Delete", systemImage: "trash")
            .foregroundStyle(VCMTheme.dark.bad)
        }
        .disabled(studio.savingCaption)

        Button {
          studio.copyCaption(
            id: captionId,
            label: cleanedText.isEmpty ? initialLabel : cleanedText,
            duration: max(0.05, parsedEnd - parsedStart)
          )
          onDismiss()
        } label: {
          Label("Copy", systemImage: "doc.on.doc")
        }

        Spacer()

        Button("Cancel") { onDismiss() }
          .keyboardShortcut(.cancelAction)

        Button(studio.savingCaption ? "Saving…" : "Save") {
          save()
        }
        .actionButton()
        .disabled(studio.savingCaption || cleanedText.isEmpty || !validTiming)
      }
    }
    .controlSize(.small)
    .padding(DeskUI.panel)
    .frame(width: 380)
    .onAppear { textFocused = true }
  }

  private func timingRow(
    title: String, text: Binding<String>, onNudge: @escaping (Double) -> Void
  ) -> some View {
    HStack(spacing: 6) {
      Text(title)
        .font(.caption)
        .foregroundStyle(.secondary)
        .frame(width: 58, alignment: .leading)
      Button("-50ms") { onNudge(-0.05) }
        .help("Shift 50 ms earlier")
      TextField("0.000", text: text)
        .studioTextField()
        .font(.caption.monospacedDigit())
        .frame(width: 76)
      Button("+50ms") { onNudge(0.05) }
        .help("Shift 50 ms later")
    }
  }

  private func nudgeStart(_ delta: Double) {
    let next = max(0, min(parsedEnd - 0.05, parsedStart + delta))
    startValue = next
    startText = String(format: "%.3f", next)
    studio.seek(next)
  }

  private func nudgeEnd(_ delta: Double) {
    let next = max(parsedStart + 0.05, min(studio.duration, parsedEnd + delta))
    endValue = next
    endText = String(format: "%.3f", next)
  }

  private func save() {
    guard !cleanedText.isEmpty, validTiming else { return }
    let initialEnd = initialStart + max(0.05, initialDuration)
    let timingChanged =
      abs(parsedStart - initialStart) > 0.0005 || abs(parsedEnd - initialEnd) > 0.0005
    let nextTimelineStart = max(0, parsedStart)
    let nextDuration = max(0.05, parsedEnd - nextTimelineStart)
    let sourceStart: Double? = timingChanged ? max(0, nextTimelineStart - sourceOffset) : nil
    let sourceDuration: Double? = timingChanged ? nextDuration : nil
    studio.updateCaption(
      id: captionId,
      label: cleanedText,
      start: sourceStart,
      duration: sourceDuration
    ) {
      studio.seek(nextTimelineStart + min(nextDuration * 0.35, 0.15))
      onDismiss()
    }
  }
}
