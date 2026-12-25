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
  private var catalog: [JSON] = []
  private var catalogExpiry = Date.distantPast

  var cachedProviders: [JSON] { Date() < catalogExpiry ? catalog : [] }

  func providers(refresh: Bool) async throws -> [JSON] {
    if !refresh && !cachedProviders.isEmpty { return catalog }
    let rows = try await api.get("/api/studio/providers" + (refresh ? "?refresh=1" : ""))[
      "providers"
    ].array
    try Task.checkCancellation()
    catalog = rows
    catalogExpiry = Date().addingTimeInterval(60)
    return rows
  }

  func open(_ id: String, video: Bool) {
    module = video ? .edits : .carousels
    if video { videoID = id } else { deckID = id }
  }

  func back() {
    videoID = nil
    deckID = nil
  }

  /// Moves the edit to the Trash (engine side) and leaves the editor if it was open.
  func deleteEdit(_ id: String) async throws {
    _ = try await api.deleteEdit(id: id)
    if videoID == id { back() }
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
        VStack(spacing: 0) {
          Color.clear
            .frame(height: DeskUI.titleInset)
            .windowDragArea()
          sidebar
            .padding(.bottom, 10)
        }
        .frame(width: 218)
        .padding(.leading, 10)
        Group {
          if let failure {
            VStack {
              Text(failure).textSelection(.enabled)
              Button("Retry connection") { attempt += 1 }
            }
          } else if connected {
            module
          } else {
            VStack(spacing: DeskUI.gap) {
              ProgressView().controlSize(.small)
              Text("Starting local engine…").foregroundStyle(.secondary)
            }
          }
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .deskControls(colors)
    .background(colors.bg)
    .ignoresSafeArea(.container, edges: .top)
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
    VStack(alignment: .leading, spacing: 3) {
      HStack(spacing: 10) {
        VourLogo(size: 24)
        Text("Vour Content")
          .font(.system(size: 15, weight: .semibold))
          .foregroundStyle(colors.fg)
      }
      .padding(.horizontal, 10)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.top, 14)
      .padding(.bottom, 16)
      .windowDragArea()

      ForEach(Module.allCases, id: \.self) { item in
        if item == .skills {
          EyebrowLabel("On this computer")
            .padding(.horizontal, 10)
            .padding(.top, 16)
            .padding(.bottom, 6)
        }
        SidebarRow(item: item, active: item == desk.module) {
          desk.module = item
        }
      }

      Spacer(minLength: 8)

      Divider()
        .overlay(colors.border)
        .padding(.vertical, 8)

      SidebarThemeToggle(theme: $theme)
    }
    .padding(.horizontal, 10)
    .padding(.bottom, 12)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(colors.panel, in: DeskUI.surface)
    .overlay(DeskUI.surface.strokeBorder(colors.border).allowsHitTesting(false))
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
  enum Action: Equatable {
    case refresh
    case schedule(String)
    case sample, importing
    case createDeck(Bool)
    case addTopic, extract
    case topic(String)
    case relink, submit, approve
    case brief, plan, save, revise, export
    case upload(Int)
  }
  var busy: Action?
  var attempt = 0
  private(set) var ready = false
  var loading: Bool { !ready && error == nil }
  var blocked: Bool { !ready || busy != nil }

  func retry() {
    error = nil
    attempt += 1
  }

  func load(_ work: @MainActor () async throws -> Void) async {
    guard !ready && !Task.isCancelled else { return }
    do {
      try await work()
      try Task.checkCancellation()
      ready = true
    } catch {
      if !Task.isCancelled { self.error = error.localizedDescription }
    }
  }

  func run(_ action: Action, _ work: @escaping @MainActor () async throws -> Void) {
    guard !blocked else { return }
    busy = action
    error = nil
    Task {
      defer { busy = nil }
      do { try await work() } catch { self.error = error.localizedDescription }
    }
  }
}

struct DeskPage<Content: View>: View {
  @Environment(\.colorScheme) private var scheme
  let title: String
  let session: ModuleSession
  @ViewBuilder var content: () -> Content
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: DeskUI.section) {
        Text(title).font(.system(size: 28, weight: .semibold))
          .frame(maxWidth: .infinity, minHeight: DeskUI.brandHeight, alignment: .leading)
          .windowDragArea()
        if session.ready || session.loading { content() }
      }.frame(maxWidth: 1180, alignment: .leading).padding(.horizontal, DeskUI.page).padding(
        .top, DeskUI.titleInset
      ).padding(.bottom, DeskUI.page)
        .background(scheme == .dark ? VCMTheme.dark.bg : VCMTheme.light.bg)
    }.sessionFeedback(session)
  }
}

extension View {
  func sessionFeedback(_ session: ModuleSession) -> some View {
    overlay(alignment: session.ready ? .bottom : .center) {
      if let error = session.error {
        HStack(spacing: DeskUI.gap) {
          Image(systemName: "exclamationmark.triangle")
          Text(error).textSelection(.enabled).lineLimit(4).help(error)
          if session.ready {
            Button("Dismiss") { session.error = nil }
          } else {
            Button("Retry") { session.retry() }
          }
        }.padding(DeskUI.panel)
          .background(.regularMaterial, in: DeskUI.surface)
          .overlay(DeskUI.surface.strokeBorder(.primary.opacity(0.12)))
          .padding(DeskUI.section)
      }
    }
  }

  func insetPanel() -> some View {
    modifier(InsetPanelModifier())
  }
}

private struct SidebarRow: View {
  let item: Module
  let active: Bool
  let action: () -> Void
  @Environment(\.colorScheme) private var scheme
  @State private var hovered = false

  var body: some View {
    let colors: VCMTheme = scheme == .dark ? .dark : .light
    let shape = RoundedRectangle(cornerRadius: 10, style: .continuous)
    Button(action: action) {
      HStack(spacing: 10) {
        Image(systemName: item.icon)
          .font(.system(size: 13.5, weight: active ? .semibold : .regular))
          .frame(width: 18)
        Text(item.rawValue)
          .font(.system(size: 13.5, weight: active ? .semibold : .regular))
        Spacer()
      }
      .padding(.horizontal, 10)
      .frame(height: 35)
      .foregroundStyle(active ? colors.onAccent : (hovered ? colors.fg : colors.muted))
      .background(
        active
          ? colors.accent
          : (hovered ? colors.fg.opacity(0.06) : .clear),
        in: shape
      )
      .contentShape(shape)
    }
    .buttonStyle(VCMPressableButtonStyle())
    .onHover { isHovering in hovered = isHovering }
    .accessibilityAddTraits(active ? .isSelected : [])
  }
}

private struct SidebarThemeToggle: View {
  @Binding var theme: String
  @Environment(\.colorScheme) private var scheme
  @State private var hovered = false

  var body: some View {
    let colors: VCMTheme = scheme == .dark ? .dark : .light
    let isDark = theme == "dark"
    let shape = RoundedRectangle(cornerRadius: 10, style: .continuous)
    Button {
      theme = isDark ? "white" : "dark"
    } label: {
      HStack(spacing: 10) {
        Image(systemName: isDark ? "sun.max" : "moon")
          .font(.system(size: 13.5, weight: .regular))
          .frame(width: 18)
        Text(isDark ? "White mode" : "Dark mode")
          .font(.system(size: 13.5, weight: .regular))
        Spacer()
      }
      .padding(.horizontal, 10)
      .frame(height: 34)
      .foregroundStyle(hovered ? colors.fg : colors.muted)
      .background(hovered ? colors.fg.opacity(0.06) : .clear, in: shape)
      .contentShape(shape)
    }
    .buttonStyle(VCMPressableButtonStyle())
    .onHover { isHovering in hovered = isHovering }
  }
}

private struct InsetPanelModifier: ViewModifier {
  @Environment(\.colorScheme) private var scheme
  func body(content: Content) -> some View {
    let colors: VCMTheme = scheme == .dark ? .dark : .light
    content
      .padding(DeskUI.panel)
      .background(colors.panel, in: DeskUI.surface)
      .overlay(DeskUI.surface.strokeBorder(colors.border).allowsHitTesting(false))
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
        let active = value == selection
        Button {
          selection = value
        } label: {
          Text(
            labels[value]
              ?? (value.contains(" ")
                ? value : value.replacingOccurrences(of: "_", with: " ").capitalized)
          )
          .font(.system(size: 12.5, weight: active ? .semibold : .medium)).lineLimit(1)
          .padding(.horizontal, 12).frame(minHeight: 30)
          .foregroundStyle(active ? palette.onAccent : palette.muted)
          .background(
            active ? palette.accent : palette.card,
            in: Capsule())
          .overlay(Capsule().strokeBorder(active ? .clear : palette.border))
        }.buttonStyle(VCMPressableButtonStyle()).accessibilityAddTraits(
          active ? .isSelected : [])
      }
    }
  }
}

struct ChipLayout: Layout {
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
        y += height + DeskUI.compact
        height = 0
      }
      points.append(CGPoint(x: x, y: y))
      x += size.width + DeskUI.compact
      height = max(height, size.height)
      used = max(x - DeskUI.compact, used)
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

@MainActor func pickFile(_ types: [UTType]) -> URL? {
  let panel = NSOpenPanel()
  panel.allowedContentTypes = types
  return panel.runModal() == .OK ? panel.url : nil
}

@MainActor func pickFiles() -> [URL] {
  let panel = NSOpenPanel()
  panel.allowsMultipleSelection = true
  return panel.runModal() == .OK ? panel.urls : []
}

@MainActor func reveal(_ path: String) {
  NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
}

extension JSON {
  var rowID: String { self["id"].string }
  func text(_ key: String) -> String { self[key].string }
}
