import Foundation

public struct TimelineRulerSpec: Equatable, Sendable {
    public let majorStep: Double
    public let minorStep: Double
    public let showMilliseconds: Bool

    public init(majorStep: Double, minorStep: Double, showMilliseconds: Bool) {
        self.majorStep = majorStep
        self.minorStep = minorStep
        self.showMilliseconds = showMilliseconds
    }
}

public enum TimelineZoom {
    public static let minZoom: Double = 1.0
    public static let maxZoom: Double = 60.0
    private static let stepFactor: Double = 1.45

    public static func clamp(_ zoom: Double) -> Double {
        guard zoom.isFinite else { return minZoom }
        return min(maxZoom, max(minZoom, zoom))
    }

    public static func stepIn(from zoom: Double) -> Double {
        clamp(clamp(zoom) * stepFactor)
    }

    public static func stepOut(from zoom: Double) -> Double {
        clamp(clamp(zoom) / stepFactor)
    }

    public static func sliderToZoom(_ value: Double) -> Double {
        let t = min(1.0, max(0.0, value.isFinite ? value : 0.0))
        return clamp(pow(maxZoom, t))
    }

    public static func zoomToSlider(_ zoom: Double) -> Double {
        let clamped = clamp(zoom)
        return log(clamped) / log(maxZoom)
    }

    /// Selects CapCut-style adaptive major/minor intervals from horizontal density (px/sec),
    /// exposing millisecond ticks (`500ms`, `200ms`, `100ms`, `50ms`, `10ms`) as the user stretches out.
    public static func rulerSpec(pixelsPerSecond: Double) -> TimelineRulerSpec {
        let pps = max(1.0, pixelsPerSecond)
        switch pps {
        case ..<25:
            return TimelineRulerSpec(majorStep: 5.0, minorStep: 1.0, showMilliseconds: false)
        case ..<60:
            return TimelineRulerSpec(majorStep: 2.0, minorStep: 0.5, showMilliseconds: false)
        case ..<130:
            return TimelineRulerSpec(majorStep: 1.0, minorStep: 0.2, showMilliseconds: false)
        case ..<280:
            return TimelineRulerSpec(majorStep: 0.5, minorStep: 0.1, showMilliseconds: true)
        case ..<620:
            return TimelineRulerSpec(majorStep: 0.2, minorStep: 0.05, showMilliseconds: true)
        case ..<1300:
            return TimelineRulerSpec(majorStep: 0.1, minorStep: 0.02, showMilliseconds: true)
        default:
            return TimelineRulerSpec(majorStep: 0.05, minorStep: 0.01, showMilliseconds: true)
        }
    }

    public static func formatRulerTime(_ seconds: Double, showMilliseconds: Bool) -> String {
        let totalMs = max(0, Int((seconds * 1000.0).rounded()))
        let mins = totalMs / 60_000
        let secs = (totalMs % 60_000) / 1000
        let ms = totalMs % 1000
        if showMilliseconds {
            return String(format: "%d:%02d.%03d", mins, secs, ms)
        }
        if ms == 0 {
            return String(format: "%d:%02d", mins, secs)
        }
        return String(format: "%d:%02d.%d", mins, secs, ms / 100)
    }

    public static func formatTimecodeMs(_ seconds: Double) -> String {
        let totalMs = max(0, Int((seconds * 1000.0).rounded()))
        let mins = totalMs / 60_000
        let secs = (totalMs % 60_000) / 1000
        let ms = totalMs % 1000
        return String(format: "%02d:%02d.%03d", mins, secs, ms)
    }
}
