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

public struct FilmstripTile: Equatable, Sendable {
    public let index: Int
    public let x: Double
    public let width: Double
    public let frameIndex: Int

    public init(index: Int, x: Double, width: Double, frameIndex: Int) {
        self.index = index
        self.x = x
        self.width = width
        self.frameIndex = frameIndex
    }
}

public enum FilmstripLayout {
    /// Constant tile width matching the video's aspect ratio at the lane height.
    /// Zooming out or stretching the timeline adds more tiles rather than stretching thumbnails.
    public static func tileWidth(
        laneHeight: Double, videoWidth: Double, videoHeight: Double
    ) -> Double {
        let h = max(16.0, laneHeight)
        let aspect = (videoWidth > 0 && videoHeight > 0) ? (videoWidth / videoHeight) : (9.0 / 16.0)
        return min(84.0, max(24.0, h * aspect))
    }

    /// Computes only the filmstrip tiles intersecting [visibleMinX, visibleMaxX] in clip-local space.
    public static func visibleTiles(
        clipWidth: Double,
        laneHeight: Double,
        videoWidth: Double,
        videoHeight: Double,
        sourceIn: Double,
        sourceOut: Double,
        mediaDuration: Double,
        frameCount: Int,
        visibleMinX: Double,
        visibleMaxX: Double,
        overscan: Int = 2
    ) -> (tileWidth: Double, tiles: [FilmstripTile]) {
        let tileW = tileWidth(laneHeight: laneHeight, videoWidth: videoWidth, videoHeight: videoHeight)
        guard clipWidth > 0, frameCount > 0 else { return (tileW, []) }
        let clampedMin = max(0, visibleMinX)
        let clampedMax = min(clipWidth, visibleMaxX)
        guard clampedMax > clampedMin else { return (tileW, []) }

        let totalTiles = max(1, Int(ceil(clipWidth / tileW)))
        let first = max(0, Int(floor(clampedMin / tileW)) - overscan)
        let last = min(totalTiles - 1, Int(ceil(clampedMax / tileW)) + overscan)
        guard first <= last else { return (tileW, []) }

        let clipSpan = max(0, sourceOut - sourceIn)
        let safeDuration = max(0.001, mediaDuration)
        var result: [FilmstripTile] = []
        result.reserveCapacity(last - first + 1)

        for i in first...last {
            let x = Double(i) * tileW
            let centerX = x + tileW * 0.5
            let u = min(1.0, max(0.0, centerX / clipWidth))
            let sourceTime = sourceIn + u * clipSpan
            let rawIdx = Int(floor((sourceTime / safeDuration) * Double(frameCount)))
            let frameIdx = min(frameCount - 1, max(0, rawIdx))
            result.append(FilmstripTile(index: i, x: x, width: tileW, frameIndex: frameIdx))
        }
        return (tileW, result)
    }
}
