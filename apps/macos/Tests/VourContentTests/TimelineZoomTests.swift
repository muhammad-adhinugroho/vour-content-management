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
}
