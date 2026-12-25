import WebKit
import XCTest

@testable import VourContentApp

final class CompositionBridgeTests: XCTestCase {
  /// The engine finds source lines from `<tag#id.class>` descriptors (see locateElementLines in project.ts).
  @MainActor func testInspectedElementsNameTagIdAndEveryClass() async throws {
    let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 400, height: 400))
    view.loadHTMLString(
      """
      <body style="margin:0"><div id="root" style="width:400px;height:400px">
      <h1 class="clip big" id="headline" style="margin:0;width:400px;height:400px">Hi</h1></div></body>
      """, baseURL: nil)
    for _ in 0..<100 {
      try await Task.sleep(for: .milliseconds(50))
      if try await view.evaluateJavaScript("!!document.getElementById('headline')") as? Bool == true { break }
    }
    let bridge = CompositionBridge()
    bridge.web = view
    let found = try await bridge.inspectElementsAt(normX: 0.5, normY: 0.5)
    XCTAssertEqual(found, ["<h1#headline.clip.big>", "<div#root>"])
  }
}
