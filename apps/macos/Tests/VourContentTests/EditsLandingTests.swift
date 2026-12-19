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

  func testStyleAfterModeChange() throws {
    let styles = try decodeStyles().filter { $0.text("slug") != "faceless-reel" } + [
      JSON.object(["slug": "faceless-reel", "title": "Faceless Reel"])
    ]
    func next(_ current: String, _ mode: String, _ list: [JSON]? = nil) -> String {
      EditsLandingView.styleAfterModeChange(current: current, to: mode, styles: list ?? styles)
    }
    XCTAssertEqual(next("faceless-reel", "footage"), "vour-adaptive")
    XCTAssertEqual(next("faceless-reel", "screen"), "vour-adaptive")
    XCTAssertEqual(next("vour-adaptive", "faceless"), "faceless-reel")
    XCTAssertEqual(next("skylight", "screen"), "skylight")
    XCTAssertEqual(next("skylight", "footage"), "skylight")
    XCTAssertEqual(next("skylight", "faceless"), "skylight")
    XCTAssertEqual(next("faceless-reel", "footage", []), "vour-adaptive")
    XCTAssertEqual(next("skylight", "faceless", []), "faceless-reel")
    XCTAssertEqual(next("storyboard", "faceless"), "faceless-reel")
    XCTAssertEqual(next("gone", "footage"), "vour-adaptive")
  }

  func testStyleFallsBackToFirstVisibleWhenDefaultIsNotOffered() throws {
    let styles = [JSON.object(["slug": "skylight", "title": "Skylight"])]
    XCTAssertEqual(
      EditsLandingView.styleAfterModeChange(current: "gone", to: "footage", styles: styles),
      "skylight")
  }

  func testFileAcceptanceNarrowsForScreen() {
    let video = URL(fileURLWithPath: "/tmp/take.mp4")
    let audio = URL(fileURLWithPath: "/tmp/voice.mp3")
    XCTAssertTrue(EditsLandingView.accepts(video, mode: "screen"))
    XCTAssertFalse(EditsLandingView.accepts(audio, mode: "screen"))
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "footage"))
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "faceless"))
  }

  func testVourAdaptiveFootageAcceptsVideoOnly() {
    let video = URL(fileURLWithPath: "/tmp/take.mov")
    let audio = URL(fileURLWithPath: "/tmp/voice.m4a")
    XCTAssertTrue(EditsLandingView.accepts(video, mode: "footage", style: "vour-adaptive"))
    XCTAssertFalse(EditsLandingView.accepts(audio, mode: "footage", style: "vour-adaptive"))
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "footage", style: "skylight"))
    XCTAssertFalse(EditsLandingView.accepts(audio, mode: "screen", style: "skylight"))
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "faceless", style: "vour-adaptive"))
    XCTAssertEqual(EditsLandingView.acceptedTypes(for: "footage", style: "vour-adaptive"), [.movie])
    XCTAssertEqual(EditsLandingView.acceptedTypes(for: "footage", style: "skylight"), [.movie, .audio])
  }
}
