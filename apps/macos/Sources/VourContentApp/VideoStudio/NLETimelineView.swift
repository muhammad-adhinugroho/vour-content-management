import SwiftUI
import VourContentCore

struct NLETimelineView: View {
  @Bindable var studio: VideoStudioViewModel
  @State private var voice = false
  @State private var music = false
  @State private var search = ""
  private let rows = ["Time", "Video", "Scenes", "Captions", "Voice", "Music & SFX", "Notes"]
  private let heights: [Double] = [18, 38, 20, 20, 30, 40, 20]

  var body: some View {
    VStack(spacing: 8) {
      transport
      HStack(spacing: 6) {
        VStack(alignment: .leading, spacing: 3) {
          ForEach(rows.indices, id: \.self) { i in
            HStack(spacing: 4) {
              Text(rows[i])
              if (i == 3 && studio.transcribing) || (i == 4 && studio.uploading == "voice")
                || (i == 5 && studio.uploading == "music")
              {
                ProgressView().controlSize(.mini).accessibilityLabel("Processing " + rows[i])
              }
            }.frame(height: heights[i])
          }
        }.foregroundStyle(.secondary).font(.caption)
        GeometryReader { proxy in
          let width = proxy.size.width * studio.zoom
          let scale = width / studio.duration
          ScrollView(.horizontal) {
            VStack(spacing: 3) {
              ruler(width, scale)
              lane(.video, scale, height: 38)
              blocks("scenes", scale)
              blocks("captions", scale)
              lane(.voice, scale, height: 30)
              VStack(spacing: 0) {
                lane(.music, scale, height: 20)
                lane(.sfx, scale, height: 20)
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
              Rectangle().frame(width: 1.5).offset(x: studio.time * scale).allowsHitTesting(false)
            }.clipped()
          }
        }.frame(height: 214)
      }
    }.buttonStyle(VCMPressableButtonStyle()).monospacedDigit()
  }

  private func ruler(_ width: Double, _ scale: Double) -> some View {
    let ticks = max(1, Int(width / 62))
    return ZStack(alignment: .leading) {
      Color.clear
      ForEach(0..<ticks, id: \.self) { i in
        let x = Double(i) * width / Double(ticks)
        Text(String(format: "╷ %.1fs", x / scale)).font(.caption2).offset(x: x)
      }
    }.frame(height: 18).contentShape(Rectangle())
      .gesture(
        DragGesture(minimumDistance: 0).onChanged { value in studio.seek(value.location.x / scale) }
      )
  }

  private func blocks(_ key: String, _ scale: Double) -> some View {
    ZStack(alignment: .leading) {
      Color.primary.opacity(0.04)
      ForEach(studio.blocks(key), id: \.self) { block in
        let start = block["start"].double
        Button {
          studio.seek(start)
        } label: {
          Text(block["label"].string).font(.caption2).lineLimit(1)
            .frame(width: max(2, block["duration"].double * scale - 1), height: 20)
            .background(.primary.opacity(0.12), in: DeskUI.clip)
        }.help(block["label"].string).offset(x: start * scale)
      }
    }.frame(height: 20)
  }

  private func lane(_ lane: Lane, _ scale: Double, height: Double) -> some View {
    ZStack(alignment: .leading) {
      Color.primary.opacity(0.04).onTapGesture { point in studio.seek(point.x / scale) }
      ForEach(studio.nle[keyPath: lane.path]) { clip in
        TimelineSegment(studio: studio, clip: clip, lane: lane, scale: scale, height: height)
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
      icon("scissors", "Split (⌘B)", "split")
      icon("trash", "Delete clip", "delete").disabled(studio.selected == nil)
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
      icon("minus.magnifyingglass", "Zoom out", "zoomOut")
      Text("\(Int(studio.zoom))×")
      icon("plus.magnifyingglass", "Zoom in", "zoomIn")
    }.frame(height: 24)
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
  @State private var shift = 0.0
  private var width: Double {
    max(3, min(clip.duration, studio.duration - clip.timelineStart) * scale - 1)
  }
  private var thumbnails: [JSON] {
    let frames = studio.timeline["filmstrip"].array
    guard !frames.isEmpty else { return [] }
    let fps = Double(frames.count) / max(0.1, studio.timeline["duration"].double)
    let start = min(frames.count - 1, Int(clip.sourceIn * fps))
    let end = min(frames.count, max(start + 1, Int(ceil(clip.sourceOut * fps))))
    return Array(frames[start..<end])
  }

  var body: some View {
    ZStack {
      Rectangle().fill(.primary.opacity(clip.muted ? 0.04 : 0.14))
      if lane == .video {
        HStack(spacing: 0) {
          ForEach(thumbnails, id: \.self) { image in
            AsyncImage(url: studio.base.appending(path: studio.route + "/media/" + image.string)) {
              phase in
              phase.image?.resizable().scaledToFill()
            }.frame(
              width: width / Double(max(1, thumbnails.count)),
              height: height
            ).clipped()
          }
        }
      } else {
        waveform
        Text(
          lane == .voice ? "\(Int(clip.gain*100))%" : (clip.source as NSString).lastPathComponent
        )
        .font(.caption2).lineLimit(1)
      }
    }.frame(width: width, height: height).clipShape(DeskUI.clip)
      .overlay(
        DeskUI.clip.strokeBorder(
          .primary.opacity(studio.selected == clip.id ? 1 : 0.18))
      )
      .contentShape(Rectangle())
      .onTapGesture { point in
        studio.selected = clip.id
        studio.lane = lane
        studio.seek(clip.timelineStart + point.x / scale)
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
