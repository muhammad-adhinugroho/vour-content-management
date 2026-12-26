import XCTest
@testable import VourContentCore

final class TimelineZoomTests: XCTestCase {
    func testZoomClampingStepAndExponentialSliderRoundTrip() {
        XCTAssertEqual(TimelineZoom.clamp(0.2), TimelineZoom.minZoom)
        XCTAssertEqual(TimelineZoom.clamp(999), TimelineZoom.maxZoom)

        let zoomed = TimelineZoom.stepIn(from: 1.0)
        XCTAssertGreaterThan(zoomed, 1.3)
        XCTAssertEqual(TimelineZoom.stepOut(from: zoomed), 1.0, accuracy: 0.001)

        XCTAssertEqual(TimelineZoom.sliderToZoom(0.0), 1.0, accuracy: 0.001)
        XCTAssertEqual(TimelineZoom.sliderToZoom(1.0), TimelineZoom.maxZoom, accuracy: 0.001)
        XCTAssertEqual(TimelineZoom.sliderToZoom(TimelineZoom.zoomToSlider(12.5)), 12.5, accuracy: 0.001)
    }

    func testAdaptiveRulerSwitchesToMillisecondTicksWhenStretchedOut() {
        let coarse = TimelineZoom.rulerSpec(pixelsPerSecond: 20)
        XCTAssertEqual(coarse.majorStep, 5.0)
        XCTAssertFalse(coarse.showMilliseconds)
        XCTAssertEqual(TimelineZoom.formatRulerTime(10.0, showMilliseconds: false), "0:10")

        let medium = TimelineZoom.rulerSpec(pixelsPerSecond: 200)
        XCTAssertEqual(medium.majorStep, 0.5)
        XCTAssertEqual(medium.minorStep, 0.1)
        XCTAssertTrue(medium.showMilliseconds)
        XCTAssertEqual(TimelineZoom.formatRulerTime(1.5, showMilliseconds: true), "0:01.500")

        let fine = TimelineZoom.rulerSpec(pixelsPerSecond: 900)
        XCTAssertEqual(fine.majorStep, 0.1)
        XCTAssertEqual(fine.minorStep, 0.02)
        XCTAssertTrue(fine.showMilliseconds)
        XCTAssertEqual(TimelineZoom.formatRulerTime(12.34, showMilliseconds: true), "0:12.340")

        let ultra = TimelineZoom.rulerSpec(pixelsPerSecond: 1800)
        XCTAssertEqual(ultra.majorStep, 0.05)
        XCTAssertEqual(ultra.minorStep, 0.01)
        XCTAssertEqual(TimelineZoom.formatTimecodeMs(65.325), "01:05.325")
    }

    func testFilmstripLayoutKeepsConstantTileWidthAndDuplicatesFramesWhenStretchedOut() {
        let portraitTile = FilmstripLayout.tileWidth(laneHeight: 44, videoWidth: 1080, videoHeight: 1920)
        XCTAssertEqual(portraitTile, 24.75, accuracy: 0.01)

        let landscapeTile = FilmstripLayout.tileWidth(laneHeight: 44, videoWidth: 1920, videoHeight: 1080)
        XCTAssertEqual(landscapeTile, 78.22, accuracy: 0.05)

        let normal = FilmstripLayout.visibleTiles(
            clipWidth: 800, laneHeight: 44, videoWidth: 1080, videoHeight: 1920,
            sourceIn: 0, sourceOut: 100, mediaDuration: 100, frameCount: 90,
            visibleMinX: 0, visibleMaxX: 800, overscan: 0
        )
        let stretched = FilmstripLayout.visibleTiles(
            clipWidth: 8000, laneHeight: 44, videoWidth: 1080, videoHeight: 1920,
            sourceIn: 0, sourceOut: 100, mediaDuration: 100, frameCount: 90,
            visibleMinX: 0, visibleMaxX: 800, overscan: 0
        )

        // Tile width stays constant instead of stretching images horizontally.
        XCTAssertEqual(normal.tileWidth, stretched.tileWidth, accuracy: 0.001)
        // Both viewports render only the visible slice (~33 tiles for 800pt), not 324 tiles.
        XCTAssertLessThanOrEqual(stretched.tiles.count, 35)
        // Stretched timeline spans early timestamps and duplicates adjacent frames frame-by-frame.
        let stretchedFrames = stretched.tiles.map(\.frameIndex)
        XCTAssertEqual(stretchedFrames.first, 0)
        XCTAssertLessThan(stretchedFrames.last ?? 99, 15)
        XCTAssertTrue(zip(stretchedFrames, stretchedFrames.dropFirst()).contains(where: ==))
    }
}
