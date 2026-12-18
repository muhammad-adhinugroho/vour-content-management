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
}
