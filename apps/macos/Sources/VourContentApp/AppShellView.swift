import SwiftUI
import UniformTypeIdentifiers
import VourContentCore

enum Module: String, CaseIterable {
  case home = "Home"
  case edits = "Edits"
  case topics = "Topics & Scripts"
  case studio = "Studio"
  case carousels = "Carousels"
  case reverse = "Reverse Engineer"
  case skills = "Skills"
  case setup = "Setup"

  var icon: String {
    switch self {
    case .home: "house"
    case .edits: "film"
    case .topics: "text.alignleft"
    case .studio: "square.grid.2x2"
    case .carousels: "square.stack"
    case .reverse: "viewfinder"
    case .skills: "books.vertical"
    case .setup: "gearshape"
    }
  }
}

@MainActor @Observable final class Workstation {
  var module: Module = .home
  var videoID: String?
  var deckID: String?
  var api = EngineAPIClient()

  func open(_ id: String, video: Bool) {
    module = video ? .edits : .carousels
    if video { videoID = id } else { deckID = id }
  }

  func back() {
    videoID = nil
    deckID = nil
  }
}

struct AppShellView: View {
  @Environment(EngineProcessManager.self) private var manager
  @Environment(Workstation.self) private var desk
  @Binding var theme: String
  @State private var failure: String?
  @State private var attempt = 0
  @State private var connected = false
  private var colors: VCMTheme { theme == "dark" ? .dark : .light }

  var body: some View {
    HStack(spacing: 0) {
      if let id = desk.videoID {
        VideoStudioView(id: id)
      } else if let id = desk.deckID {
        CarouselStudioView(id: id)
      } else {
        sidebar
        colors.border.frame(width: 1)
        Group {
          if let failure {
            VStack {
              Text(failure).textSelection(.enabled)
              Button("Retry connection") { attempt += 1 }
            }
          } else if connected {
            module
          } else {
            ProgressView("Starting local engine")
          }
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .background(colors.bg)
    .foregroundStyle(colors.fg)
    .task(id: attempt) {
      failure = nil
      do {
        try await manager.ensureRunning()
        desk.api = EngineAPIClient(baseURL: manager.baseURL)
        connected = true
      } catch { failure = error.localizedDescription }
    }
  }

  private var sidebar: some View {
    VStack(alignment: .leading, spacing: 5) {
      HStack(spacing: 10) {
        BrandMoonMark().frame(width: 24, height: 24)
        Text("Vour Content").font(.title3.bold())
      }.padding(.leading, 10).padding(.bottom, 28)
      ForEach(Module.allCases, id: \.self) { item in
        if item == .skills {
          Spacer()
          Divider().padding(.vertical, 8)
        }
        Button {
          desk.module = item
        } label: {
          HStack(spacing: 12) {
            Image(systemName: item.icon).frame(width: 18)
            Text(item.rawValue)
            Spacer()
          }
          .padding(11)
          .foregroundStyle(item == desk.module ? colors.fg : colors.muted)
          .background(
            item == desk.module ? colors.card : .clear, in: RoundedRectangle(cornerRadius: 8)
          )
          .contentShape(Rectangle())
        }.buttonStyle(VCMPressableButtonStyle())
      }
      Chips(["dark", "white"], selection: $theme).padding(.top, 12)
    }
    .padding(.horizontal, 16).padding(.vertical, 24)
    .frame(width: 228).background(colors.panel)
  }

  @ViewBuilder private var module: some View {
    switch desk.module {
    case .home: HomeView()
    case .edits: EditsLandingView()
    case .topics: TopicsView()
    case .studio: StudioVaultView()
    case .carousels: CarouselsView()
    case .reverse: ReverseEngineerView()
    case .skills: SkillsAndSetupView(setup: false)
    case .setup: SkillsAndSetupView(setup: true)
    }
  }
}

@MainActor @Observable final class ModuleSession {
  var data: JSON = [:]
  var error: String?
  var busy: String?

  func run(_ title: String = "Loading", _ work: @escaping @MainActor () async throws -> Void) {
    guard busy == nil else { return }
    busy = title
    error = nil
    Task {
      defer { busy = nil }
      do { try await work() } catch { self.error = error.localizedDescription }
    }
  }
}

struct DeskPage<Content: View>: View {
  let title: String
  let session: ModuleSession
  @ViewBuilder var content: () -> Content
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 22) {
        Text(title).font(.system(size: 29, weight: .semibold))
        content().disabled(session.busy != nil)
      }.frame(maxWidth: 1180, alignment: .leading).padding(32)
    }.sessionFeedback(session)
  }
}

extension View {
  func sessionFeedback(_ session: ModuleSession) -> some View {
    safeAreaInset(edge: .top) {
      if let busy = session.busy {
        ProgressView(busy).controlSize(.small).padding(10)
      } else if let error = session.error {
        HStack {
          Image(systemName: "exclamationmark.triangle")
          Text(error).textSelection(.enabled)
          Button("Dismiss") { session.error = nil }
        }.padding(12)
      }
    }
  }

  func insetPanel() -> some View {
    padding(18).background(.primary.opacity(0.045), in: RoundedRectangle(cornerRadius: 18))
  }

  func actionButton() -> some View {
    buttonStyle(DeskActionStyle())
  }
}

private struct DeskActionStyle: ButtonStyle {
  @Environment(\.colorScheme) private var scheme
  @Environment(\.isEnabled) private var enabled

  func makeBody(configuration: Configuration) -> some View {
    let colors: VCMTheme = scheme == .dark ? .dark : .light
    configuration.label
      .font(.body.weight(.semibold))
      .padding(.horizontal, 16).padding(.vertical, 9)
      .foregroundStyle(colors.onAccent)
      .background(colors.accent, in: Capsule())
      .opacity(enabled ? 1 : 0.4)
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
  }
}

struct Chips: View {
  @Environment(\.colorScheme) private var scheme
  private var palette: VCMTheme { scheme == .dark ? .dark : .light }
  let values: [String]
  @Binding var selection: String
  let labels: [String: String]
  init(_ values: [String], selection: Binding<String>, labels: [String: String] = [:]) {
    self.values = values
    _selection = selection
    self.labels = labels
  }
  var body: some View {
    ChipLayout {
      ForEach(values, id: \.self) { value in
        Button {
          selection = value
        } label: {
          Text(
            labels[value]
              ?? (value.contains(" ")
                ? value : value.replacingOccurrences(of: "_", with: " ").capitalized)
          )
          .font(.callout.weight(.medium)).lineLimit(1)
          .padding(.horizontal, 11).padding(.vertical, 7)
          .foregroundStyle(value == selection ? palette.onAccent : palette.fg)
          .background(
            value == selection ? palette.accent : palette.elevated,
            in: RoundedRectangle(cornerRadius: 8))
        }.buttonStyle(VCMPressableButtonStyle()).accessibilityAddTraits(
          value == selection ? .isSelected : [])
      }
    }
  }
}

private struct ChipLayout: Layout {
  private func positions(_ width: CGFloat, _ views: Subviews) -> ([CGPoint], CGSize) {
    var points = [CGPoint]()
    var x: CGFloat = 0
    var y: CGFloat = 0
    var height: CGFloat = 0
    var used: CGFloat = 0
    for view in views {
      let size = view.sizeThatFits(.unspecified)
      if x > 0 && x + size.width > width {
        x = 0
        y += height + 6
        height = 0
      }
      points.append(CGPoint(x: x, y: y))
      x += size.width + 6
      height = max(height, size.height)
      used = max(x - 6, used)
    }
    return (points, CGSize(width: used, height: y + height))
  }
  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    positions(proposal.width ?? .infinity, subviews).1
  }
  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    for (view, point) in zip(subviews, positions(bounds.width, subviews).0) {
      view.place(
        at: CGPoint(x: bounds.minX + point.x, y: bounds.minY + point.y), proposal: .unspecified)
    }
  }
}

struct AgentChips: View {
  @Binding var agent: String
  var body: some View {
    Text("AI Agent").font(.headline)
    Chips(
      ["claude", "codex", "opencode", "antigravity", "freebuff"], selection: $agent,
      labels: ["claude": "Claude Code", "opencode": "OpenCode", "freebuff": "Freebuff (TUI)"])
  }
}

@MainActor func pickFile(_ types: [UTType]) -> URL? {
  let panel = NSOpenPanel()
  panel.allowedContentTypes = types
  return panel.runModal() == .OK ? panel.url : nil
}

@MainActor func reveal(_ path: String) {
  NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
}

extension JSON {
  var rowID: String { self["id"].string }
  func text(_ key: String) -> String { self[key].string }
}
