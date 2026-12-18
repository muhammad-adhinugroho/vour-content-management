import SwiftUI
import VourContentCore
import WebKit

// Keep the same geometry in both themes, including when Reduce Motion is enabled.
struct SkeletonBar: View {
  var width: CGFloat? = nil
  var height: CGFloat = 12
  var body: some View {
    RoundedRectangle(cornerRadius: min(height / 2, VCMTheme.cardRadius), style: .continuous)
      .fill(.primary.opacity(0.105))
      .frame(width: width, height: height)
      .accessibilityHidden(true)
  }
}

struct LoadingPlaceholder<Content: View>: View {
  let label: String
  @ViewBuilder var content: () -> Content
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var dim = false

  var body: some View {
    content()
      .opacity(dim && !reduceMotion ? 0.55 : 1)
      .allowsHitTesting(false)
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(label)
      .task(id: reduceMotion) {
        dim = false
        guard !reduceMotion else { return }
        try? await Task.sleep(for: .milliseconds(180))
        guard !Task.isCancelled else { return }
        withAnimation(.easeInOut(duration: 1).repeatForever(autoreverses: true)) { dim = true }
      }
  }
}

struct LoadingRows: View {
  var count = 5
  var compact = false
  var trailing: CGFloat = 108
  var body: some View {
    LoadingPlaceholder(label: "Loading list") {
      VStack(spacing: 0) {
        ForEach(0..<count, id: \.self) { index in
          Divider()
          HStack(spacing: DeskUI.gap) {
            SkeletonBar(width: 20, height: 20)
            VStack(alignment: .leading, spacing: DeskUI.compact) {
              SkeletonBar(width: [210, 156, 240][index % 3], height: 14)
              if !compact { SkeletonBar(width: 122) }
            }
            Spacer()
            SkeletonBar(width: trailing, height: compact ? 14 : DeskUI.controlHeight)
          }.padding(.vertical, DeskUI.gap)
        }
      }
    }
  }
}

struct LoadingGrid: View {
  var library = false
  var body: some View {
    LoadingPlaceholder(label: "Loading cards") {
      LazyVGrid(
        columns: [GridItem(.adaptive(minimum: library ? 268 : 240), spacing: DeskUI.gap)],
        spacing: DeskUI.gap
      ) {
        ForEach(0..<6, id: \.self) { index in
          VStack(alignment: .leading, spacing: DeskUI.gap) {
            SkeletonBar(width: 80)
            SkeletonBar(height: 16)
            SkeletonBar(width: index.isMultiple(of: 2) ? 135 : 165)
            if library {
              SkeletonBar()
              SkeletonBar(width: 154, height: DeskUI.controlHeight)
            }
          }.insetPanel()
        }
      }
    }
  }
}

struct EditorSkeleton: View {
  let video: Bool
  var body: some View {
    LoadingPlaceholder(label: video ? "Loading video editor" : "Loading carousel editor") {
      HStack(spacing: DeskUI.gap) {
        VStack(alignment: .leading, spacing: DeskUI.section) {
          SkeletonBar(height: DeskUI.controlHeight)
          ForEach(0..<6, id: \.self) { _ in
            HStack {
              SkeletonBar(width: 18, height: 18)
              SkeletonBar()
            }
          }
          Spacer()
        }.studioPane().frame(width: video ? 196 : 220)
        VStack(spacing: DeskUI.gap) {
          SkeletonBar(height: DeskUI.controlHeight)
          DeskUI.control.fill(.primary.opacity(0.05)).frame(maxHeight: .infinity)
          if video {
            ForEach(0..<3, id: \.self) { _ in SkeletonBar(height: DeskUI.smallHeight) }
          }
        }.studioPane()
        VStack(alignment: .leading, spacing: DeskUI.gap) {
          SkeletonBar(width: 115, height: 16)
          HStack {
            SkeletonBar(height: DeskUI.controlHeight)
            SkeletonBar(height: DeskUI.controlHeight)
          }
          SkeletonBar()
          SkeletonBar(width: 180)
          Spacer()
          SkeletonBar(height: 82)
          SkeletonBar(width: 102, height: DeskUI.controlHeight)
        }.studioPane().frame(width: 316)
      }
    }
  }
}

extension View {
  // Retain the button's intrinsic size, including its hit area, during short requests.
  func working(_ active: Bool, _ label: String) -> some View {
    disabled(active)
      .opacity(active ? 0 : 1)
      .accessibilityHidden(active)
      .overlay {
        if active {
          ViewThatFits(in: .horizontal) {
            HStack(spacing: DeskUI.compact) {
              ProgressView().controlSize(.mini)
              Text(label).font(.caption.weight(.medium)).lineLimit(1)
            }.fixedSize().padding(.horizontal, DeskUI.compact)
            ProgressView().controlSize(.small)
          }
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .background(.primary.opacity(0.08), in: DeskUI.control)
          .accessibilityElement(children: .ignore).accessibilityLabel(label).help(label)
        }
      }
  }

  func moduleLoad(_ session: ModuleSession, _ work: @escaping @MainActor () async throws -> Void)
    -> some View
  {
    task(id: session.attempt) { await session.load(work) }
  }
}

// Observe WebKit directly so a quick slide change never flashes a spinner.
final class PreviewWebView: WKWebView {
  private let spinner = NSProgressIndicator()
  private var observation: NSKeyValueObservation?
  private var pending: Task<Void, Never>?

  override init(frame: CGRect, configuration: WKWebViewConfiguration) {
    super.init(frame: frame, configuration: configuration)
    spinner.style = .spinning
    spinner.controlSize = .small
    spinner.isDisplayedWhenStopped = false
    spinner.setAccessibilityLabel("Loading preview")
    spinner.translatesAutoresizingMaskIntoConstraints = false
    addSubview(spinner)
    NSLayoutConstraint.activate([
      spinner.centerXAnchor.constraint(equalTo: centerXAnchor),
      spinner.centerYAnchor.constraint(equalTo: centerYAnchor),
    ])
    observation = observe(\.isLoading) { [weak self] _, _ in
      Task { @MainActor in self?.updateSpinner() }
    }
  }

  required init?(coder: NSCoder) { nil }

  private func updateSpinner() {
    pending?.cancel()
    guard isLoading else {
      spinner.stopAnimation(nil)
      return
    }
    pending = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(200))
      guard !Task.isCancelled, let self, isLoading else { return }
      spinner.startAnimation(nil)
    }
  }
}
