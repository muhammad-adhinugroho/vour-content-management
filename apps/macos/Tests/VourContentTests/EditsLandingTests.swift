import XCTest

@testable import VourContentApp
@testable import VourContentCore

final class EditsLandingTests: XCTestCase {
  func testDefaultStyleFollowsMode() {
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "footage"), "vour-adaptive")
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "screen"), "vour-adaptive")
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "faceless"), "faceless-reel")
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "something-else"), "vour-adaptive")
  }

  private func decodeStyles() throws -> [JSON] {
    let body = """
      {"styles":[
        {"slug":"vour-adaptive","title":"Vour Adaptive","group":"Featured","modes":["footage","screen"]},
        {"slug":"skylight","title":"Skylight"},
        {"slug":"storyboard","title":"Storyboard"},
        {"slug":"faceless-reel","title":"Faceless Reel","modes":["faceless"]}
      ]}
      """
    return try JSONDecoder().decode(JSON.self, from: Data(body.utf8))["styles"].array
  }

  func testDecodesModesArrayWhenPresentAndAbsent() throws {
    let styles = try decodeStyles()
    XCTAssertEqual(styles[0]["modes"].array.map(\.string), ["footage", "screen"])
    XCTAssertEqual(styles[1]["modes"].array, [])
    XCTAssertEqual(styles[1].text("slug"), "skylight")
  }

  func testVisibleStylesFilterByModes() throws {
    let styles = try decodeStyles()
    func slugs(_ mode: String) -> [String] {
      EditsLandingView.visibleStyles(styles, mode: mode).map { $0.text("slug") }
    }
    XCTAssertEqual(slugs("footage"), ["vour-adaptive", "skylight", "storyboard"])
    XCTAssertEqual(slugs("screen"), ["vour-adaptive", "skylight", "storyboard"])
    XCTAssertEqual(slugs("faceless"), ["skylight", "faceless-reel"])
  }
}
