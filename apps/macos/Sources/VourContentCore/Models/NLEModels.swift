import Foundation

public enum AspectPreset: String, CaseIterable, Codable, Sendable {
    case vertical9x16 = "9:16", landscape16x9 = "16:9", square1x1 = "1:1", classic4x3 = "4:3", custom
}
public enum FitMode: String, CaseIterable, Codable, Sendable { case fill, fit }
public struct AspectRatio: Codable, Equatable, Sendable {
    public var preset: AspectPreset
    public var width, height: Int
    public var fitMode: FitMode
    public init(preset: AspectPreset = .vertical9x16, width: Int = 1080, height: Int = 1920, fitMode: FitMode = .fill) {
        self.preset = preset
        self.width = NLEState.clampEven(width)
        self.height = NLEState.clampEven(height)
        self.fitMode = fitMode
    }
}

public typealias NLEVideoClip = NLEClip
public typealias NLEAudioClip = NLEClip
public typealias NLEMusicClip = NLEClip
public typealias NLESfxClip = NLEClip

public struct NLEClip: Identifiable, Codable, Equatable, Sendable {
    public var id, source: String
    public var sourceIn, sourceOut, timelineStart, gain: Double
    public var muted: Bool
    public var fadeIn, fadeOut: Double
    public var waveform: [Double]
    public var duration: Double { sourceOut - sourceIn }
    public var timelineEnd: Double { timelineStart + duration }

    public init(id: String = UUID().uuidString, source: String, sourceIn: Double = 0,
                sourceOut: Double, timelineStart: Double = 0, gain: Double = 1, muted: Bool = false,
                fadeIn: Double = 0, fadeOut: Double = 0, waveform: [Double] = []) {
        self.id = id
        self.source = source
        self.sourceIn = sourceIn
        self.sourceOut = sourceOut
        self.timelineStart = timelineStart
        self.gain = gain
        self.muted = muted
        self.fadeIn = fadeIn
        self.fadeOut = fadeOut
        self.waveform = waveform
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        try self.init(id: c.decode(String.self, forKey: .id), source: c.decode(String.self, forKey: .source),
                      sourceIn: c.decode(Double.self, forKey: .sourceIn), sourceOut: c.decode(Double.self, forKey: .sourceOut),
                      timelineStart: c.decode(Double.self, forKey: .timelineStart),
                      gain: c.decodeIfPresent(Double.self, forKey: .gain) ?? 1,
                      muted: c.decodeIfPresent(Bool.self, forKey: .muted) ?? false,
                      fadeIn: c.decodeIfPresent(Double.self, forKey: .fadeIn) ?? 0,
                      fadeOut: c.decodeIfPresent(Double.self, forKey: .fadeOut) ?? 0,
                      waveform: c.decodeIfPresent([Double].self, forKey: .waveform) ?? [])
    }
}

public extension Array where Element == NLEClip {
    @discardableResult
    mutating func split(id: String, at t: Double) -> Bool {
        guard let i = firstIndex(where: { clip in clip.id == id }),
              t >= self[i].timelineStart + 0.1, t <= self[i].timelineEnd - 0.1 else { return false }
        var right = self[i]
        right.id = UUID().uuidString
        right.sourceIn += t - right.timelineStart
        right.timelineStart = t
        right.fadeIn = 0
        self[i].sourceOut = right.sourceIn
        self[i].fadeOut = 0
        insert(right, at: i + 1)
        return true
    }

    mutating func delete(id: String, ripple: Bool) {
        guard let index = firstIndex(where: { clip in clip.id == id }) else { return }
        let clip = remove(at: index)
        if ripple {
            for i in indices where self[i].timelineStart >= clip.timelineEnd - 1e-8 {
                self[i].timelineStart = Swift.max(0, self[i].timelineStart - clip.duration)
            }
        }
    }

    mutating func trim(id: String, inDelta: Double, outDelta: Double, maxSourceDuration: Double) {
        guard let i = firstIndex(where: { clip in clip.id == id }), maxSourceDuration >= 0.1 else { return }
        let old = self[i]
        let start = Swift.max(0, old.sourceIn - old.timelineStart,
                              Swift.min(old.sourceIn + inDelta, old.sourceOut - 0.1, maxSourceDuration - 0.1))
        guard start + 0.1 <= maxSourceDuration else { return }
        self[i].timelineStart += start - old.sourceIn
        self[i].sourceIn = start
        self[i].sourceOut = Swift.min(maxSourceDuration, Swift.max(start + 0.1, old.sourceOut + outDelta))
    }
}

public enum NLEClipboardLane: String, Codable, Equatable, Sendable {
    case video, voice, music, sfx
}

public struct NLEClipboardItem: Codable, Equatable, Sendable {
    public let lane: NLEClipboardLane
    public let clip: NLEClip
    /// Aligned dialogue stem copied alongside a video clip when present.
    public let linkedVoice: NLEClip?

    public init(lane: NLEClipboardLane, clip: NLEClip, linkedVoice: NLEClip? = nil) {
        self.lane = lane
        self.clip = clip
        self.linkedVoice = linkedVoice
    }
}

public struct NLEHistory: Equatable, Sendable {
    public private(set) var past: [NLEState] = []
    public private(set) var future: [NLEState] = []
    public let limit: Int

    public init(limit: Int = 80) {
        self.limit = max(1, limit)
    }

    public var canUndo: Bool { !past.isEmpty }
    public var canRedo: Bool { !future.isEmpty }

    public mutating func record(_ previous: NLEState) {
        if past.last == previous { return }
        past.append(previous)
        if past.count > limit { past.removeFirst(past.count - limit) }
        future.removeAll()
    }

    public mutating func undo(current: NLEState) -> NLEState? {
        guard let previous = past.popLast() else { return nil }
        future.append(current)
        return previous
    }

    public mutating func redo(current: NLEState) -> NLEState? {
        guard let next = future.popLast() else { return nil }
        past.append(current)
        return next
    }

    public mutating func clear() {
        past.removeAll()
        future.removeAll()
    }
}

public struct NLEState: Codable, Equatable, Sendable {
    public var aspectRatio = AspectRatio()
    public var videoClips: [NLEClip] = []
    public var voiceClips: [NLEClip] = []
    public var musicClips: [NLEClip] = []
    public var sfxClips: [NLEClip] = []
    public var autoDuckMusic = true
    public var duckAmountDb: Double = -12
    public init() {}

    public static func singleClipDefault(source: String, duration: Double, width: Int, height: Int) -> Self {
        var state = Self()
        let preset: AspectPreset = switch (width, height) {
        case (1080,1920): .vertical9x16
        case (1920,1080): .landscape16x9
        case (1080,1080): .square1x1
        case (1440,1080): .classic4x3
        default: .custom
        }
        state.applyAspectPreset(preset, customWidth: width, customHeight: height)
        state.videoClips = [.init(source: source, sourceOut: duration)]
        return state
    }

    public static func clampEven(_ value: Int) -> Int {
        let bounded = min(3840, max(240, value))
        return bounded + bounded % 2
    }

    public mutating func applyAspectPreset(_ preset: AspectPreset, customWidth: Int? = nil, customHeight: Int? = nil) {
        let size = switch preset {
        case .vertical9x16: (1080,1920)
        case .landscape16x9: (1920,1080)
        case .square1x1: (1080,1080)
        case .classic4x3: (1440,1080)
        case .custom: (customWidth ?? aspectRatio.width, customHeight ?? aspectRatio.height)
        }
        aspectRatio = AspectRatio(preset: preset, width: size.0, height: size.1, fitMode: aspectRatio.fitMode)
    }

    public var totalDuration: Double { videoClips.map(\.timelineEnd).max() ?? (voiceClips + musicClips + sfxClips).map(\.timelineEnd).max() ?? 0 }

    public func timelineToSourceTime(_ t: Double) -> (clip: NLEClip, sourceTime: Double)? {
        guard let clip = videoClips.first(where: { clip in t >= clip.timelineStart && t < clip.timelineEnd }) else { return nil }
        return (clip, clip.sourceIn + (t - clip.timelineStart))
    }

    // Keep an aligned dialogue stem in sync until the editor moves or cuts it independently.
    // Imported recordings are independent even when they span the entire timeline.
    private func dialogueIndex(for clip: NLEClip) -> Int? {
        voiceClips.firstIndex { voice in
            !voice.source.hasPrefix("work/audio/") && !voice.source.hasPrefix("work/recordings/") &&
            abs(voice.timelineStart - clip.timelineStart) < 1e-6 &&
            abs(voice.sourceIn - clip.sourceIn) < 1e-6 && abs(voice.sourceOut - clip.sourceOut) < 1e-6
        }
    }

    @discardableResult
    public mutating func splitVideoClip(at t: Double) -> Bool {
        guard let clip = timelineToSourceTime(t)?.clip else { return false }
        guard videoClips.split(id: clip.id, at: t) else { return false }
        if let i = dialogueIndex(for: clip) { voiceClips.split(id: voiceClips[i].id, at: t) }
        return true
    }

    public mutating func trimVideoClip(id: String, inDelta: Double, outDelta: Double, maxSourceDuration: Double) {
        guard let i = videoClips.firstIndex(where: { clip in clip.id == id }) else { return }
        let clip = videoClips[i]
        let previousEnd = i > 0 ? videoClips[i - 1].timelineEnd : 0
        let nextStart = i + 1 < videoClips.count ? videoClips[i + 1].timelineStart : .infinity
        videoClips.trim(id: id, inDelta: max(inDelta, previousEnd - clip.timelineStart),
                        outDelta: min(outDelta, nextStart - clip.timelineEnd), maxSourceDuration: maxSourceDuration)
        if let j = dialogueIndex(for: clip) {
            voiceClips[j].timelineStart = videoClips[i].timelineStart
            voiceClips[j].sourceIn = videoClips[i].sourceIn
            voiceClips[j].sourceOut = videoClips[i].sourceOut
        }
    }

    public mutating func deleteVideoClip(id: String, ripple: Bool) {
        guard let clip = videoClips.first(where: { item in item.id == id }) else { return }
        if let j = dialogueIndex(for: clip) {
            let stem = voiceClips.remove(at: j).source
            if ripple {
                for i in voiceClips.indices where voiceClips[i].source == stem && voiceClips[i].timelineStart >= clip.timelineEnd - 1e-8 {
                    voiceClips[i].timelineStart = max(0, voiceClips[i].timelineStart - clip.duration)
                }
            }
        }
        videoClips.delete(id: id, ripple: ripple)
    }

    public func copyClip(lane: NLEClipboardLane, id: String) -> NLEClipboardItem? {
        switch lane {
        case .video:
            guard let clip = videoClips.first(where: { $0.id == id }) else { return nil }
            let linked = dialogueIndex(for: clip).map { voiceClips[$0] }
            return NLEClipboardItem(lane: .video, clip: clip, linkedVoice: linked)
        case .voice:
            guard let clip = voiceClips.first(where: { $0.id == id }) else { return nil }
            return NLEClipboardItem(lane: .voice, clip: clip)
        case .music:
            guard let clip = musicClips.first(where: { $0.id == id }) else { return nil }
            return NLEClipboardItem(lane: .music, clip: clip)
        case .sfx:
            guard let clip = sfxClips.first(where: { $0.id == id }) else { return nil }
            return NLEClipboardItem(lane: .sfx, clip: clip)
        }
    }

    @discardableResult
    public mutating func pasteClip(_ item: NLEClipboardItem, at t: Double, ripple: Bool = true) -> NLEClip {
        let target = max(0, t)
        var copy = item.clip
        copy.id = UUID().uuidString

        switch item.lane {
        case .video:
            videoClips.sort { $0.timelineStart < $1.timelineStart }
            let duration = copy.duration
            var insertAt = target

            if let containing = videoClips.first(where: { target > $0.timelineStart + 1e-6 && target < $0.timelineEnd - 1e-6 }) {
                if target >= containing.timelineStart + 0.1 && target <= containing.timelineEnd - 0.1 {
                    _ = splitVideoClip(at: target)
                    insertAt = target
                } else if target - containing.timelineStart < containing.timelineEnd - target {
                    insertAt = containing.timelineStart
                } else {
                    insertAt = containing.timelineEnd
                }
            } else if let prior = videoClips.last(where: { $0.timelineEnd <= target + 1e-6 }),
                      abs(target - prior.timelineEnd) < 0.02 {
                insertAt = prior.timelineEnd
            }

            if let nextStart = videoClips.first(where: { $0.timelineStart >= insertAt - 1e-6 })?.timelineStart {
                let overlapShift = max(0, (insertAt + duration) - nextStart)
                let shift = ripple && nextStart <= insertAt + 1e-6 ? duration : overlapShift
                if shift > 1e-8 {
                    for i in videoClips.indices where videoClips[i].timelineStart >= nextStart - 1e-6 {
                        videoClips[i].timelineStart += shift
                    }
                    for i in voiceClips.indices
                    where !voiceClips[i].source.hasPrefix("work/audio/")
                        && !voiceClips[i].source.hasPrefix("work/recordings/")
                        && voiceClips[i].timelineStart >= nextStart - 1e-6 {
                        voiceClips[i].timelineStart += shift
                    }
                }
            }

            copy.timelineStart = insertAt
            videoClips.append(copy)
            videoClips.sort { $0.timelineStart < $1.timelineStart }

            if var linked = item.linkedVoice {
                linked.id = UUID().uuidString
                linked.timelineStart = insertAt
                voiceClips.append(linked)
                voiceClips.sort { $0.timelineStart < $1.timelineStart }
            }
            return copy

        case .voice:
            copy.timelineStart = target
            voiceClips.append(copy)
            voiceClips.sort { $0.timelineStart < $1.timelineStart }
            return copy

        case .music:
            copy.timelineStart = target
            musicClips.append(copy)
            musicClips.sort { $0.timelineStart < $1.timelineStart }
            return copy

        case .sfx:
            copy.timelineStart = target
            sfxClips.append(copy)
            sfxClips.sort { $0.timelineStart < $1.timelineStart }
            return copy
        }
    }
}

public struct FrameRegion: Codable, Equatable, Sendable {
    public let x, y, w, h, fw, fh: Int
}
public enum CircleGeometry {
    /// Strokes are normalized to the composition with origin at the top left.
    public static func boundingRegion(strokes: [[[Double]]], compWidth: Int, compHeight: Int) -> FrameRegion? {
        guard compWidth > 0, compHeight > 0 else { return nil }
        var x = compWidth, y = compHeight, right = 0, bottom = 0
        for point in strokes.joined() where point.count >= 2 && point[0].isFinite && point[1].isFinite {
            let px = max(0, min(1, point[0])) * Double(compWidth)
            let py = max(0, min(1, point[1])) * Double(compHeight)
            x = min(x, Int(px), compWidth - 1)
            y = min(y, Int(py), compHeight - 1)
            right = max(right, Int(ceil(px)))
            bottom = max(bottom, Int(ceil(py)))
        }
        guard x < compWidth else { return nil }
        return FrameRegion(x: x, y: y, w: max(1,right - x), h: max(1,bottom - y), fw: compWidth, fh: compHeight)
    }
}
