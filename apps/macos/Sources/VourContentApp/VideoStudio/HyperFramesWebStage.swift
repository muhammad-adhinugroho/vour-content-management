import SwiftUI
import VourContentCore
import WebKit

@MainActor
final class CompositionBridge: NSObject, WKNavigationDelegate {
  weak var web: WKWebView?
  private var command = ""
  private var ready = false

  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
    ready = true
    view.evaluateJavaScript(command)
  }

  func update(_ view: WKWebView, url: URL, time: Double?, fit: FitMode) {
    let timeValue = time ?? 0
    let visibleLiteral = time == nil ? "false" : "true"
    let fitLiteral = fit == .fit ? "fit" : "fill"
    let next = """
      (() => {
        window.__vcmStage = { time: \(timeValue), visible: \(visibleLiteral), fit: '\(fitLiteral)' };
        const apply = () => {
          const cur = window.__vcmStage;
          const root = document.querySelector('[data-composition-id]');
          if (!root) return;
          document.body.style.margin = '0';
          document.body.style.overflow = 'hidden';
          document.body.style.background = 'black';
          const w = +root.dataset.width || 1080, h = +root.dataset.height || 1920;
          // Keep the composition unscaled while async setup measures fonts/DOM (e.g. Slab captions).
          if (window.__hfTimelinesBuilding) {
            Object.assign(root.style, {
              position: 'absolute', width: w + 'px', height: h + 'px',
              left: '0px', top: '0px', transformOrigin: '0 0', transform: 'none',
              visibility: 'hidden'
            });
            if (!window.__vcmWaitBound) {
              window.__vcmWaitBound = true;
              let done = false;
              const finish = () => {
                if (done) return;
                if (window.__hfTimelinesBuilding) { requestAnimationFrame(finish); return; }
                done = true;
                window.__vcmWaitBound = false;
                setTimeout(apply, 0);
              };
              window.addEventListener('hf-timelines-built', finish, { once: true });
              requestAnimationFrame(finish);
            }
            return;
          }
          const scale = Math[cur.fit === 'fit' ? 'min' : 'max'](innerWidth / w, innerHeight / h);
          Object.assign(root.style, {
            position: 'absolute', width: w + 'px', height: h + 'px',
            left: (innerWidth - w * scale) / 2 + 'px',
            top: (innerHeight - h * scale) / 2 + 'px',
            transformOrigin: '0 0', transform: 'scale(' + scale + ')',
            visibility: cur.visible ? 'visible' : 'hidden'
          });
          document.querySelectorAll('video,audio').forEach(e => e.muted = true);
          // Storyboard is served directly in WKWebView without the HyperFrames player.
          if (root.dataset.compositionId === 'storyboard' && window.__timelines?.storyboard) {
            window.__timelines.storyboard.seek(cur.time);
            const take = root.querySelector('#take');
            if (take && Math.abs(take.currentTime - cur.time) > 0.015) take.currentTime = cur.time;
            return;
          }
          const control = { source: 'hf-parent', type: 'control' };
          window.postMessage({ ...control, action: 'set-muted', muted: true }, '*');
          window.postMessage({ ...control, action: 'seek', timeSeconds: cur.time, seekMode: 'commit' }, '*');
        };
        apply();
      })()
      """
    command = next
    if web !== view || view.url != url && !view.isLoading {
      web = view
      ready = false
      view.navigationDelegate = self
      view.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData))
    } else if ready {
      view.evaluateJavaScript(next)
    }
  }

  /// Elements under a point as `<tag#id.class>`, the form the engine matches to source lines.
  func inspectElementsAt(normX: Double, normY: Double) async throws -> [String] {
    let js = """
      document.elementsFromPoint(innerWidth*\(normX), innerHeight*\(normY))
        .filter(e=>e.id || e.classList.length)
        .map(e=>'<'+e.tagName.toLowerCase()+(e.id && '#'+e.id)+[...e.classList].map(c=>'.'+c).join('')+'>')
        .slice(0,6)
      """
    return try await web?.evaluateJavaScript(js) as? [String] ?? []
  }
}

struct HyperFramesWebStage: NSViewRepresentable {
  let url: URL
  let time: Double?
  let fit: FitMode
  let bridge: CompositionBridge
  let size: CGSize

  func makeNSView(context: Context) -> WKWebView {
    PreviewWebView(frame: CGRect(origin: .zero, size: size), configuration: WKWebViewConfiguration())
  }
  func updateNSView(_ view: WKWebView, context: Context) {
    bridge.update(view, url: url, time: time, fit: fit)
  }
}
