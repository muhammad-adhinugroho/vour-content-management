import XCTest
import VourContentCore

final class VourArtworkTests: XCTestCase {
    func testLogoPreservesSourceScaleAndEqualMargins() {
        for tile in [CGRect(x: 0, y: 0, width: 36, height: 36),
                     CGRect(x: 0, y: 0, width: 34, height: 34),
                     CGRect(x: 100, y: 100, width: 824, height: 824)] {
            let image = VourArtwork.frame(in: tile)
            XCTAssertEqual(image.size, tile.size)
            let scale = image.width / 1600
            let mark = CGRect(x: image.minX + 467 * scale, y: image.minY + 416 * scale,
                              width: 768 * scale, height: 768 * scale)
            XCTAssertEqual(mark.midX, tile.midX, accuracy: 0.01)
            XCTAssertEqual(mark.midY, tile.midY, accuracy: 0.01)
            XCTAssertEqual(mark.minX - tile.minX, tile.width * 0.26, accuracy: 0.01)
        }
    }
}
