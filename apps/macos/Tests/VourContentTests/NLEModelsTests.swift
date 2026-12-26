import XCTest
@testable import VourContentCore

final class NLEModelsTests: XCTestCase {
    func testAspectPresetsAndEvenDimensionClamping() {
        XCTAssertEqual(NLEState.clampEven(1081), 1082)
        XCTAssertEqual(NLEState.clampEven(12), 240)
        XCTAssertEqual(NLEState.clampEven(9999), 3840)

        var state = NLEState.singleClipDefault(source: "out/final.mp4", duration: 10, width: 1080, height: 1920)
        state.applyAspectPreset(.landscape16x9, customWidth: nil, customHeight: nil)
        XCTAssertEqual(state.aspectRatio.width, 1920)
        XCTAssertEqual(state.aspectRatio.height, 1080)

        state.applyAspectPreset(.custom, customWidth: 1081, customHeight: 1351)
        XCTAssertEqual(state.aspectRatio.width, 1082)
        XCTAssertEqual(state.aspectRatio.height, 1352)
    }

    func testSplitRejectsEdgeMicroFragmentsAndRippleDeletesMiddleSegment() {
        var state = NLEState.singleClipDefault(source: "out/final.mp4", duration: 10.0, width: 1080, height: 1920)
        XCTAssertFalse(state.splitVideoClip(at: 0.04))
        XCTAssertFalse(state.splitVideoClip(at: 9.96))

        XCTAssertTrue(state.splitVideoClip(at: 3.0))
        XCTAssertTrue(state.splitVideoClip(at: 7.0))
        XCTAssertEqual(state.videoClips.count, 3)

        let middleId = state.videoClips[1].id
        state.deleteVideoClip(id: middleId, ripple: true)
        XCTAssertEqual(state.videoClips.count, 2)
        XCTAssertEqual(state.videoClips[1].timelineStart, 3.0, accuracy: 0.001)
        XCTAssertEqual(state.totalDuration, 6.0, accuracy: 0.001)

        let mapped = state.timelineToSourceTime(3.5)
        XCTAssertEqual(mapped?.sourceTime ?? -1, 7.5, accuracy: 0.001)
    }
}

extension NLEModelsTests {
    func testTrimPreventsOverlapAndNonRippleDeleteKeepsGap() throws {
        var state = NLEState.singleClipDefault(source: "a.mov", duration: 5, width: 640, height: 360)
        XCTAssertTrue(state.splitVideoClip(at: 1))
        XCTAssertTrue(state.splitVideoClip(at: 3))
        let middle = state.videoClips[1]
        state.trimVideoClip(id: middle.id, inDelta: -1, outDelta: 2, maxSourceDuration: 5)
        XCTAssertEqual(state.videoClips[1], middle)
        state.trimVideoClip(id: middle.id, inDelta: 3, outDelta: 0, maxSourceDuration: 5)
        XCTAssertEqual(state.videoClips[1].duration, 0.1, accuracy: 1e-8)
        state.deleteVideoClip(id: middle.id, ripple: false)
        XCTAssertNil(state.timelineToSourceTime(2))
        XCTAssertEqual(state.timelineToSourceTime(3)?.sourceTime, 3)
    }

    func testWireAndNormalizedCircle() throws {
        let clip: JSON = ["id":"clip", "source":"raw.mp4", "timelineStart":0, "sourceIn":0, "sourceOut":2]
        let model = try clip.decode(NLEClip.self)
        XCTAssertEqual(model.gain, 1)
        XCTAssertFalse(model.muted)
        let region = try XCTUnwrap(CircleGeometry.boundingRegion(strokes: [[[0.25,0.5],[2,0.75]]], compWidth: 640, compHeight: 480))
        XCTAssertEqual(region.x, 160)
        XCTAssertEqual(region.w, 480)
        XCTAssertEqual(region.h, 120)
    }
}

extension NLEModelsTests {
    func testVideoEditsKeepSeededDialogueAlignedAndImportedAudioIndependent() {
        var state = NLEState.singleClipDefault(source: "raw/take.mp4", duration: 10, width: 1920, height: 1080)
        let extra = NLEClip(source: "work/audio/extra.wav", sourceOut: 10)
        state.voiceClips = [NLEClip(source: "work/mix.wav", sourceOut: 10), extra]
        XCTAssertTrue(state.splitVideoClip(at: 2))
        XCTAssertTrue(state.splitVideoClip(at: 6))
        state.deleteVideoClip(id: state.videoClips[1].id, ripple: true)
        state.trimVideoClip(id: state.videoClips[1].id, inDelta: 0.25, outDelta: -1, maxSourceDuration: 10)
        XCTAssertEqual(state.voiceClips.last, extra)
        XCTAssertEqual(state.voiceClips[1].sourceIn, 6.25)
        XCTAssertEqual(state.voiceClips[1].timelineStart, 2.25)
        XCTAssertEqual(state.voiceClips[1].timelineEnd, state.totalDuration)
    }

    func testCopyAndPasteVideoClipWithLinkedDialogueAvoidsOverlapAndKeepsSync() throws {
        var state = NLEState.singleClipDefault(source: "raw/take.mp4", duration: 10, width: 1080, height: 1920)
        let importedVoice = NLEClip(source: "work/audio/vo.m4a", sourceIn: 0, sourceOut: 4, timelineStart: 1, gain: 1.2)
        state.voiceClips = [NLEClip(source: "work/mix.wav", sourceOut: 10), importedVoice]
        XCTAssertTrue(state.splitVideoClip(at: 2))

        // Copy the 0..2s video segment (carries its synced dialogue stem) and paste inside 2..10s at t=5s.
        let item = try XCTUnwrap(state.copyClip(lane: .video, id: state.videoClips[0].id))
        XCTAssertEqual(item.lane, .video)
        XCTAssertNotNil(item.linkedVoice)

        let pasted = state.pasteClip(item, at: 5.0, ripple: true)
        XCTAssertNotEqual(pasted.id, state.videoClips[0].id)
        XCTAssertEqual(pasted.timelineStart, 5.0, accuracy: 1e-6)
        XCTAssertEqual(pasted.duration, 2.0, accuracy: 1e-6)
        XCTAssertEqual(state.videoClips.count, 4)
        XCTAssertEqual(state.totalDuration, 12.0, accuracy: 1e-6)

        // Verify zero overlap across all sorted video segments.
        for (a, b) in zip(state.videoClips, state.videoClips.dropFirst()) {
            XCTAssertGreaterThanOrEqual(b.timelineStart, a.timelineEnd - 1e-6)
        }
        // Tail segment shifted from 5..10s to 7..12s, and synced dialogue shifted with it.
        XCTAssertEqual(state.videoClips[3].timelineStart, 7.0, accuracy: 1e-6)
        XCTAssertEqual(state.videoClips[3].sourceIn, 5.0, accuracy: 1e-6)
        XCTAssertTrue(state.voiceClips.contains {
            $0.source == "work/mix.wav" && abs($0.timelineStart - 5.0) < 1e-6 && abs($0.sourceOut - 2.0) < 1e-6
        })
        XCTAssertTrue(state.voiceClips.contains {
            $0.source == "work/mix.wav" && abs($0.timelineStart - 7.0) < 1e-6 && abs($0.sourceIn - 5.0) < 1e-6
        })
        // Imported voice clip remains untouched.
        XCTAssertTrue(state.voiceClips.contains(importedVoice))
    }

    func testCopyAndPasteVoiceClipPreservesPropertiesWithoutModifyingVideo() throws {
        var state = NLEState.singleClipDefault(source: "out/final.mp4", duration: 10, width: 1080, height: 1920)
        let voice = NLEClip(
            source: "work/recordings/voice-1.m4a", sourceIn: 0.5, sourceOut: 3.0,
            timelineStart: 1.0, gain: 1.4, muted: false, fadeIn: 0.1, fadeOut: 0.2,
            waveform: [0.2, 0.8, 0.5]
        )
        state.voiceClips = [voice]

        let copied = try XCTUnwrap(state.copyClip(lane: .voice, id: voice.id))
        XCTAssertEqual(copied.lane, .voice)
        XCTAssertNil(copied.linkedVoice)

        let pasted = state.pasteClip(copied, at: 6.25, ripple: true)
        XCTAssertNotEqual(pasted.id, voice.id)
        XCTAssertEqual(pasted.source, voice.source)
        XCTAssertEqual(pasted.sourceIn, voice.sourceIn, accuracy: 1e-6)
        XCTAssertEqual(pasted.sourceOut, voice.sourceOut, accuracy: 1e-6)
        XCTAssertEqual(pasted.timelineStart, 6.25, accuracy: 1e-6)
        XCTAssertEqual(pasted.gain, 1.4, accuracy: 1e-6)
        XCTAssertEqual(pasted.waveform, [0.2, 0.8, 0.5])
        XCTAssertEqual(state.voiceClips.count, 2)
        XCTAssertEqual(state.videoClips.count, 1)
    }

    func testNLEHistoryUndoRedoClearsFutureOnNewEditAndRespectsLimit() {
        var history = NLEHistory(limit: 2)
        XCTAssertFalse(history.canUndo)
        XCTAssertFalse(history.canRedo)

        var s0 = NLEState.singleClipDefault(source: "out/final.mp4", duration: 10, width: 1080, height: 1920)
        var s1 = s0
        XCTAssertTrue(s1.splitVideoClip(at: 3.0))
        history.record(s0)

        var s2 = s1
        XCTAssertTrue(s2.splitVideoClip(at: 6.0))
        history.record(s1)

        var s3 = s2
        s3.deleteVideoClip(id: s3.videoClips[1].id, ripple: true)
        history.record(s2)

        // Limit = 2 keeps [s1, s2] and drops s0.
        XCTAssertEqual(history.past.count, 2)
        XCTAssertTrue(history.canUndo)

        let backTo2 = history.undo(current: s3)
        XCTAssertEqual(backTo2, s2)
        XCTAssertTrue(history.canRedo)

        let backTo1 = history.undo(current: s2)
        XCTAssertEqual(backTo1, s1)
        XCTAssertFalse(history.canUndo)

        let forwardTo2 = history.redo(current: s1)
        XCTAssertEqual(forwardTo2, s2)

        // Recording a new branch clears redo history.
        history.record(s2)
        XCTAssertFalse(history.canRedo)
        _ = s0
    }
}
