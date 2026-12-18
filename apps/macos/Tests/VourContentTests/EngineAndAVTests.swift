import XCTest
@preconcurrency import AVFoundation
@testable import VourContentCore

final class EngineAndAVTests: XCTestCase {
    func testBuildDaemonEnvironmentInjectsToolchainPathsForFinderLaunch() {
        let env = EngineProcessManager.buildDaemonEnvironment(
            vcmRoot: URL(fileURLWithPath: "/Users/zero/Projects/Vour-Content-Management"),
            port: 4801,
            baseEnv: ["PATH": "/usr/bin:/bin", "HOME": "/Users/zero"]
        )
        let path = env["PATH"] ?? ""
        XCTAssertTrue(path.contains("/opt/homebrew/bin"))
        XCTAssertTrue(path.contains("/Users/zero/.local/bin"))
        XCTAssertTrue(path.contains("/Users/zero/.opencode/bin"))
        XCTAssertTrue(path.contains("/Users/zero/.cache/vour-editor/venv/bin"))
        XCTAssertEqual(env["VCM_ENGINE_PORT"], "4801")
    }

    @MainActor
    func testNativeAVBuilderCreatesAudioOnlyAndVideoAudioPlayerItemsFromSynthesizedClips() async throws {
        let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("vcm-av-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: tmp, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tmp) }

        let vid = tmp.appendingPathComponent("clip.mp4")
        let vo = tmp.appendingPathComponent("vo.wav")
        let bgm = tmp.appendingPathComponent("bgm.wav")

        let ff = Process()
        ff.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/ffmpeg")
        ff.arguments = ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=640x360:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", vid.path]
        try ff.run(); ff.waitUntilExit()

        for wav in [vo, bgm] {
            let p = Process()
            p.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/ffmpeg")
            p.arguments = ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:duration=2", wav.path]
            try p.run(); p.waitUntilExit()
        }

        var nle = NLEState.singleClipDefault(source: "clip.mp4", duration: 2.0, width: 640, height: 360)
        _ = nle.splitVideoClip(at: 1.0)
        nle.voiceClips = [NLEAudioClip(id: "vo", source: "vo.wav", sourceIn: 0, sourceOut: 1.5, timelineStart: 0, gain: 1.0, muted: false)]
        nle.musicClips = [NLEMusicClip(id: "bgm", source: "bgm.wav", sourceIn: 0, sourceOut: 2.0, timelineStart: 0, gain: 0.5, fadeIn: 0.2, fadeOut: 0.2)]

        let item = try await NativeAVBuilder.buildPlayerItem(projectDir: tmp, nle: nle, includeVideoTrack: true)
        XCTAssertNotNil(item.audioMix)
        let duration = try await item.asset.load(.duration)
        XCTAssertEqual(duration.seconds, 2.0, accuracy: 0.001)
        XCTAssertEqual(item.audioMix?.inputParameters.count, 2)
        let video = try await item.asset.loadTracks(withMediaType: .video)
        XCTAssertEqual(video.count, 1)

        let live = try await NativeAVBuilder.buildPlayerItem(projectDir: tmp, nle: nle, includeVideoTrack: false)
        let liveTracks = try await live.asset.loadTracks(withMediaType: .video)
        XCTAssertTrue(liveTracks.isEmpty)
        XCTAssertEqual(live.audioMix?.inputParameters.count, 2)

        nle.voiceClips[0].muted = true
        nle.musicClips.removeAll()
        let silent = try await NativeAVBuilder.buildPlayerItem(projectDir: tmp, nle: nle, includeVideoTrack: false)
        let silentDuration = try await silent.asset.load(.duration)
        XCTAssertEqual(silentDuration.seconds, 2, accuracy: 0.001)
        let playable = try await silent.asset.load(.isPlayable)
        XCTAssertTrue(playable)
        let player = AVPlayer(playerItem: silent)
        defer { player.pause() }
        player.rate = 1
        for _ in 0..<50 {
            try await Task.sleep(for: .milliseconds(100))
            if player.currentTime().seconds > 1.1 { break }
        }
        XCTAssertGreaterThan(player.currentTime().seconds, 1.1)
    }

    func testOverlappingDialogueDucksMusicOnceAndRestoresGain() throws {
        let music = NLEClip(source: "music.wav", sourceOut: 10, gain: 0.5, fadeIn: 1, fadeOut: 1)
        let voices = [NLEClip(source: "voice.wav", sourceOut: 3, timelineStart: 2),
                      NLEClip(source: "voice.wav", sourceOut: 3, timelineStart: 4)]
        let points = Dictionary(uniqueKeysWithValues: NativeAVBuilder.envelope(music, voices: voices, duckDB: -12))
        XCTAssertEqual(points[0], 0)
        XCTAssertEqual(points[10], 0)
        XCTAssertEqual(points[9], 0.5)
        XCTAssertEqual(try XCTUnwrap(points[4]), 0.125594, accuracy: 0.00001)
    }
}
