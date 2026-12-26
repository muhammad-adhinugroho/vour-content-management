import XCTest

@testable import VourContentApp
@testable import VourContentCore

final class EditsLandingTests: XCTestCase {
  func testDefaultStyleFollowsMode() {
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "footage"), "graphite")
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "faceless"), "slab")
    XCTAssertEqual(EditsLandingView.defaultStyle(for: "something-else"), "graphite")
  }

  /// Slab replaced Faceless Reel; an old pick that is no longer offered falls back to it.
  func testReplacedStyleFallsBackToItsSuccessor() throws {
    XCTAssertEqual(
      EditsLandingView.styleAfterModeChange(
        current: "faceless-reel", to: "faceless", styles: try decodeStyles()), "slab")
  }

  private func decodeStyles() throws -> [JSON] {
    let body = """
      {"styles":[
        {"slug":"graphite","title":"Graphite","group":"Featured","modes":["footage"]},
        {"slug":"lightbox","title":"Lightbox","group":"Featured","modes":["footage"]},
        {"slug":"skylight","title":"Skylight"},
        {"slug":"storyboard","title":"Storyboard"},
        {"slug":"slab","title":"AI","modes":["faceless"]},
        {"slug":"life","title":"Life","modes":["faceless"]}
      ]}
      """
    return try JSONDecoder().decode(JSON.self, from: Data(body.utf8))["styles"].array
  }

  func testDecodesModesArrayWhenPresentAndAbsent() throws {
    let styles = try decodeStyles()
    XCTAssertEqual(styles[0]["modes"].array.map(\.string), ["footage"])
    XCTAssertEqual(styles[2]["modes"].array, [])
    XCTAssertEqual(styles[2].text("slug"), "skylight")
  }

  func testVisibleStylesFilterByModes() throws {
    let styles = try decodeStyles()
    func slugs(_ mode: String) -> [String] {
      EditsLandingView.visibleStyles(styles, mode: mode).map { $0.text("slug") }
    }
    XCTAssertEqual(slugs("footage"), ["graphite", "lightbox", "skylight", "storyboard"])
    XCTAssertEqual(slugs("faceless"), ["skylight", "slab", "life"])
  }

  func testStyleAfterModeChange() throws {
    let styles = try decodeStyles().filter { $0.text("slug") != "slab" } + [
      JSON.object(["slug": "slab", "title": "AI"])
    ]
    func next(_ current: String, _ mode: String, _ list: [JSON]? = nil) -> String {
      EditsLandingView.styleAfterModeChange(current: current, to: mode, styles: list ?? styles)
    }
    XCTAssertEqual(next("slab", "footage"), "graphite")
    XCTAssertEqual(next("life", "faceless"), "life")
    XCTAssertEqual(next("life", "footage"), "graphite")
    XCTAssertEqual(next("graphite", "faceless"), "slab")
    XCTAssertEqual(next("lightbox", "faceless"), "slab")
    XCTAssertEqual(next("skylight", "footage"), "skylight")
    XCTAssertEqual(next("skylight", "faceless"), "skylight")
    XCTAssertEqual(next("slab", "footage", []), "graphite")
    XCTAssertEqual(next("skylight", "faceless", []), "slab")
    XCTAssertEqual(next("storyboard", "faceless"), "slab")
    XCTAssertEqual(next("gone", "footage"), "graphite")
  }

  func testStyleFallsBackToFirstVisibleWhenDefaultIsNotOffered() throws {
    let styles = [JSON.object(["slug": "skylight", "title": "Skylight"])]
    XCTAssertEqual(
      EditsLandingView.styleAfterModeChange(current: "gone", to: "footage", styles: styles),
      "skylight")
  }

  func testMaterialKeepsWhatAnEditCanShowOnce() {
    func url(_ name: String) -> URL { URL(fileURLWithPath: "/tmp/" + name) }
    let first = EditsLandingView.addMaterial(
      [url("rec.MOV"), url("shot.png"), url("app.vue"), url("tune.mp3"), url("run.exe"), url(".env")], to: [])
    XCTAssertEqual(first.files, [url("rec.MOV"), url("shot.png"), url("app.vue"), url("tune.mp3")])
    XCTAssertEqual(first.refused, ["run.exe", ".env"])
    let again = EditsLandingView.addMaterial([url("shot.png"), url("b.md")], to: first.files)
    XCTAssertEqual(again.files.count, 5)
    XCTAssertEqual(again.refused, [])
    let many = EditsLandingView.addMaterial((0..<25).map { url("s\($0).png") }, to: [])
    XCTAssertEqual(many.files.count, EditsLandingView.materialLimit)
    XCTAssertEqual(many.refused.count, 5)
  }

  func testStylesThatStageTheSpeakerAcceptVideoOnly() {
    let video = URL(fileURLWithPath: "/tmp/take.mov")
    let audio = URL(fileURLWithPath: "/tmp/voice.m4a")
    for style in ["graphite", "lightbox"] {
      XCTAssertTrue(EditsLandingView.accepts(video, mode: "footage", style: style))
      XCTAssertFalse(EditsLandingView.accepts(audio, mode: "footage", style: style))
      XCTAssertEqual(EditsLandingView.acceptedTypes(for: "footage", style: style), [.movie])
    }
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "footage", style: "skylight"))
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "faceless", style: "slab"))
    XCTAssertTrue(EditsLandingView.accepts(audio, mode: "faceless", style: "life"))
    XCTAssertEqual(
      EditsLandingView.acceptedTypes(for: "footage", style: "skylight"), [.movie, .audio])
  }
}
