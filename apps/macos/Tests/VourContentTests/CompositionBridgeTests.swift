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

  @MainActor func testKeepsRootUnscaledWhileTimelinesBuildingThenScalesAndSeeks() async throws {
    let dir = FileManager.default.temporaryDirectory.appending(path: "vcm-bridge-\(UUID().uuidString)")
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let file = dir.appending(path: "index.html")
    let html = """
      <!doctype html>
      <html><head>
      <script>
        window.__hfTimelinesBuilding = true;
        window.__lastSeek = null;
        window.addEventListener('message', (e) => {
          if (e.data && e.data.source === 'hf-parent' && e.data.action === 'seek') {
            window.__lastSeek = e.data.timeSeconds;
          }
        });
      </script>
      </head><body style="margin:0">
      <div id="root" data-composition-id="main" data-width="1080" data-height="1920">
        <div id="probe" style="width:200px;height:40px"></div>
      </div>
      <script>
        setTimeout(() => {
          window.__measuredWidth = document.getElementById('probe').getBoundingClientRect().width;
          window.__hfTimelinesBuilding = false;
          window.dispatchEvent(new Event('hf-timelines-built'));
        }, 120);
      </script>
      </body></html>
      """
    try html.write(to: file, atomically: true, encoding: .utf8)

    let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 324, height: 576))
    let bridge = CompositionBridge()
    bridge.update(view, url: file, time: 24.778, fit: .fit)

    var measured = 0.0
    var scaledRoot = 0.0
    var lastSeek = -1.0
    for _ in 0..<80 {
      try await Task.sleep(for: .milliseconds(50))
      if let m = try? await view.evaluateJavaScript("window.__measuredWidth") as? Double,
        let r = try? await view.evaluateJavaScript(
          "document.getElementById('root').getBoundingClientRect().width") as? Double,
        let vis = try? await view.evaluateJavaScript(
          "getComputedStyle(document.getElementById('root')).visibility") as? String,
        let s = try? await view.evaluateJavaScript("window.__lastSeek") as? Double,
        vis == "visible"
      {
        measured = m
        scaledRoot = r
        lastSeek = s
        break
      }
    }

    XCTAssertEqual(measured, 200.0, accuracy: 0.5)
    XCTAssertEqual(scaledRoot, 324.0, accuracy: 1.0)
    XCTAssertEqual(lastSeek, 24.778, accuracy: 0.001)
  }
}
