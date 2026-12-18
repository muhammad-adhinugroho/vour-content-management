@preconcurrency import AVFoundation
import Observation

private func time(_ seconds: Double) -> CMTime { CMTime(seconds: seconds, preferredTimescale: 60000) }

public enum NativeAVBuilder {
    /// Piecewise envelope in timeline seconds. Evaluate all fades and speech at
    /// the same breakpoints so overlapping dialogue never compounds attenuation.
    static func envelope(_ clip: NLEClip, voices: [NLEClip], duckDB: Double) -> [(Double,Float)] {
        let start = clip.timelineStart, end = clip.timelineEnd
        let attack = 0.045, release = 0.12
        let duck = pow(10, duckDB / 20)
        var points: Set<Double> = [start,end,start + clip.fadeIn,end - clip.fadeOut]
        for v in voices {
            points.formUnion([v.timelineStart - attack, v.timelineStart, v.timelineEnd, v.timelineEnd + release])
        }
        var result = [(Double,Float)]()
        for t in points.sorted() where t >= start && t <= end {
            let fadeIn = clip.fadeIn > 0 ? min(1,(t-start)/clip.fadeIn) : 1
            let fadeOut = clip.fadeOut > 0 ? min(1,(end-t)/min(clip.duration,clip.fadeOut)) : 1
            var activity = 0.0
            for voice in voices {
                activity = max(activity, min(1, 1+(t-voice.timelineStart)/attack, 1+(voice.timelineEnd-t)/release))
            }
            let gain = clip.gain * fadeIn * fadeOut
            result.append((t, Float(gain * (1 - activity * (1-duck)))))
        }
        return result
    }

    // A trackless AVMutableComposition ignores insertEmptyTimeRange. Seed a
    // silent sample so live scenes still have a clock with every lane muted.
    @MainActor private static let silence: Result<AVURLAsset, Error> = Result {
        let temp = FileManager.default.temporaryDirectory
        let cached = temp.appending(component: "vcm-silence-10s.caf")
        if FileManager.default.fileExists(atPath: cached.path) { return AVURLAsset(url: cached) }
        let file = temp.appending(component: "vcm-\(UUID().uuidString).caf")
        defer { try? FileManager.default.removeItem(at: file) }
        guard let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 441000),
              let data = buffer.floatChannelData else { throw EngineError("Cannot create silent audio") }
        buffer.frameLength = buffer.frameCapacity
        data[0].update(repeating: 0, count: Int(buffer.frameLength))
        let output = try AVAudioFile(forWriting: file, settings: format.settings)
        try output.write(from: buffer)
        output.close()
        do { try FileManager.default.moveItem(at: file, to: cached) }
        catch CocoaError.fileWriteFileExists { /* Another instance wrote the same silent clip. */ }
        return AVURLAsset(url: cached)
    }

    @MainActor public static func buildPlayerItem(projectDir: URL, nle: NLEState, includeVideoTrack: Bool) async throws -> AVPlayerItem {
        let composition = AVMutableComposition()
        var assets = [String:AVURLAsset]()
        func source(_ clip: NLEClip) -> AVURLAsset {
            if let asset = assets[clip.source] { return asset }
            let file: URL
            if clip.source.hasPrefix("sfx/") {
                let pack = "video-skills/NextPhase-EditorV1/skill/editor-v1/sfx/71 SFX PACK"
                file = EngineProcessManager.root.appending(path: pack).appending(component: String(clip.source.dropFirst(4)))
            } else {
                file = projectDir.appending(path: clip.source)
            }
            let asset = AVURLAsset(url: file)
            assets[clip.source] = asset
            return asset
        }
        func add(_ type: AVMediaType) throws -> AVMutableCompositionTrack {
            guard let track = composition.addMutableTrack(withMediaType: type, preferredTrackID: kCMPersistentTrackID_Invalid)
            else { throw EngineError("Cannot add \(type.rawValue) track") }
            return track
        }

        if includeVideoTrack, !nle.videoClips.isEmpty {
            let video = try add(.video)
            for clip in nle.videoClips.sorted(by: { lhs,rhs in lhs.timelineStart < rhs.timelineStart }) {
                try Task.checkCancellation()
                guard let track = try await source(clip).loadTracks(withMediaType: .video).first else {
                    throw EngineError("No video track in \(clip.source)")
                }
                video.preferredTransform = try await track.load(.preferredTransform)
                try video.insertTimeRange(CMTimeRange(start: time(clip.sourceIn), end: time(clip.sourceOut)),
                                          of: track, at: time(clip.timelineStart))
            }
        }

        let voices = nle.voiceClips.filter { clip in !clip.muted && clip.gain > 0 }
        var parameters = [AVAudioMixInputParameters]()
        for (clips, music) in [(voices,false), (nle.musicClips,true), (nle.sfxClips,false)] {
            for clip in clips where !clip.muted && clip.gain > 0 && clip.timelineStart < nle.totalDuration {
                try Task.checkCancellation()
                guard let track = try await source(clip).loadTracks(withMediaType: .audio).first else {
                    throw EngineError("No audio track in \(clip.source)")
                }
                let range = try await track.load(.timeRange)
                let limit = min(clip.sourceOut, clip.sourceIn + nle.totalDuration - clip.timelineStart)
                let segment = range.intersection(CMTimeRange(start: time(clip.sourceIn), end: time(limit)))
                guard segment.duration.seconds > 0 else { continue }
                let points = envelope(clip, voices: music && nle.autoDuckMusic ? voices : [], duckDB: nle.duckAmountDb)
                // Each AVAudioMix input is capped at unity. Share requested gain
                // across two synchronized tracks for the 100–200% slider range.
                let copies: Float = clip.gain > 1 ? 2 : 1
                for _ in 0..<Int(copies) {
                    let audio = try add(.audio)
                    let offset = clip.timelineStart + segment.start.seconds - clip.sourceIn
                    try audio.insertTimeRange(segment, of: track, at: time(offset))
                    let input = AVMutableAudioMixInputParameters(track: audio)
                    for (a,b) in zip(points,points.dropFirst()) where time(b.0) > time(a.0) {
                        input.setVolumeRamp(fromStartVolume: a.1/copies, toEndVolume: b.1/copies,
                            timeRange: CMTimeRange(start: time(a.0), end: time(b.0)))
                    }
                    parameters.append(input)
                }
            }
        }
        if composition.duration < time(nle.totalDuration) {
            guard let silent = try await silence.get().loadTracks(withMediaType: .audio).first else {
                throw EngineError("Cannot open silent audio")
            }
            let clock = try add(.audio)
            let end = time(nle.totalDuration)
            var cursor = composition.duration
            while cursor < end {
                let length = min(time(10), end - cursor)
                try clock.insertTimeRange(CMTimeRange(start: .zero, duration: length), of: silent, at: cursor)
                cursor = cursor + length
            }
        }
        let mix = AVMutableAudioMix()
        mix.inputParameters = parameters
        let item = AVPlayerItem(asset: composition)
        item.audioMix = mix
        return item
    }
}

@MainActor @Observable public final class MicRecorderService {
    @ObservationIgnored private var recorder: AVAudioRecorder?
    @ObservationIgnored private var meter: Task<Void,Never>?
    public private(set) var level = 0.0
    public var isRecording: Bool { recorder?.isRecording == true }
    public init() {}

    @discardableResult
    public func startRecording(in directory: URL) throws -> URL {
        if let recorder, recorder.isRecording { return recorder.url }
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let url = directory.appending(component: "voice-\(Int(Date().timeIntervalSince1970 * 1000)).m4a")
        let audio = try AVAudioRecorder(url: url, settings: [
            AVFormatIDKey: kAudioFormatMPEG4AAC,
            AVSampleRateKey: 44100,
            AVNumberOfChannelsKey: 1,
            AVEncoderBitRateKey: 128000
        ])
        audio.isMeteringEnabled = true
        guard audio.record() else { throw EngineError("Could not start microphone recording") }
        recorder = audio
        meter = Task { [weak self, weak audio] in
            while !Task.isCancelled, let audio, audio.isRecording {
                audio.updateMeters()
                self?.level = max(0, min(1, 1 + Double(audio.averagePower(forChannel: 0))/60))
                try? await Task.sleep(for: .milliseconds(50))
            }
        }
        return url
    }

    @discardableResult
    public func stopRecording() -> URL? {
        meter?.cancel()
        level = 0
        let url = recorder?.url
        recorder?.stop()
        recorder = nil
        return url
    }
}
