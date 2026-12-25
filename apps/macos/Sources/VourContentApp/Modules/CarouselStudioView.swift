import SwiftUI
import UniformTypeIdentifiers
import VourContentCore
import WebKit

struct CarouselStudioView: View {
  let id: String
  @Environment(Workstation.self) private var desk
  @Environment(\.colorScheme) private var scheme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var session = ModuleSession()
  @State private var showNavigation = true
  @State private var showInspector = true
  @State private var modelID = ""
  @State private var provider = "local-claude"
  @State private var idea = ""
  @State private var brief = ""
  @State private var instruction = ""
  @State private var scope = "slide"
  @State private var page = 0
  @State private var step = 0
  @State private var copied = ""
  @State private var notice = ""
  @State private var confirmBack = false

  private let steps = ["Idea", "Markdown brief", "Web evidence", "Review", "Export"]
  private var path: String { "/api/carousels/" + id }
  private var deck: JSON { session.data["carousel"] }
  private var slides: [JSON] { deck["plan"]["slides"].array }
  private var evidence: [Int] {
    slides.indices.filter { i in slides[i]["mockup"].text("type") == "screenshot" }
  }
  private var missing: [Int] {
    evidence.filter { i in
      let mockup = slides[i]["mockup"]
      return mockup.text("evidenceStatus") != "captured"
        || mockup["screenshotImage"].text("dataUrl").isEmpty
    }
  }
  private var hashtags: String {
    deck["hashtags"].array.map { tag in tag.string.hasPrefix("#") ? tag.string : "#" + tag.string }
      .joined(separator: " ")
  }

  var body: some View {
    let colors: VCMTheme = scheme == .dark ? .dark : .light
    VStack(spacing: DeskUI.compact) {
      HStack(spacing: 4) {
        Button {
          if reduceMotion {
            showNavigation.toggle()
          } else {
            withAnimation(.easeOut(duration: 0.15)) { showNavigation.toggle() }
          }
        } label: {
          Image(systemName: "sidebar.left")
        }
        .toolbarButton(active: showNavigation)
        .help(showNavigation ? "Hide slides sidebar" : "Show slides sidebar")
        .accessibilityLabel("Toggle slides sidebar")

        Button {
          if session.ready && brief != deck.text("briefMd") {
            confirmBack = true
          } else {
            desk.back()
          }
        } label: {
          Image(systemName: "arrow.left")
        }
        .toolbarButton()
        .help("Back to Carousels")
        .accessibilityLabel("Back to Carousels")

        HStack(spacing: DeskUI.compact) {
          VourLogo(size: 18)
          Text(deck.text("title"))
            .font(.system(size: 13, weight: .medium))
            .foregroundStyle(colors.fg.opacity(0.9))
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: DeskUI.toolbarControl)
            .windowDragArea()
        }
        .padding(.leading, 4)

        Text("@vourdev · 1080 × 1350")
          .font(.system(size: 12).monospacedDigit())
          .foregroundStyle(colors.muted)
          .padding(.trailing, 4)

        Button {
          if reduceMotion {
            showInspector.toggle()
          } else {
            withAnimation(.easeOut(duration: 0.15)) { showInspector.toggle() }
          }
        } label: {
          Image(systemName: "sidebar.right")
        }
        .toolbarButton(active: showInspector)
        .help(showInspector ? "Hide inspector" : "Show inspector")
        .accessibilityLabel("Toggle inspector")
      }
      .frame(height: DeskUI.toolbarHeight)
      .padding(.leading, DeskUI.windowControls)
      .padding(.trailing, DeskUI.panel)

      Group {
        if session.loading {
          EditorSkeleton(video: false)
        } else if session.ready {
          HStack(spacing: DeskUI.gap) {
            if showNavigation {
              ScrollView { navigation }.studioPane().frame(width: 220)
            }
            center.frame(maxWidth: .infinity, maxHeight: .infinity).studioPane()
            if showInspector {
              ScrollView { inspector }.studioPane().frame(width: 316)
            }
          }
        } else {
          Color.clear
        }
      }
      .padding(.horizontal, DeskUI.panel)
      .padding(.bottom, DeskUI.panel)
      .sessionFeedback(session)
    }
    .disabled(session.busy != nil)
    .alert("Discard unsaved brief changes?", isPresented: $confirmBack) {
      Button("Keep editing", role: .cancel) {}
      Button("Discard", role: .destructive) { desk.back() }
    }
    .moduleLoad(session) {
      try await reload()
      idea = deck.text("title")
      provider = deck.text("model")
      modelID = deck.text("modelId")
      brief = deck.text("briefMd")
      step = slides.isEmpty ? (brief.isEmpty ? 0 : 1) : (missing.isEmpty ? 3 : 2)
    }
  }

  private var navigation: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      ForEach(steps.indices, id: \.self) { index in
        Button {
          step = index
        } label: {
          Label(steps[index], systemImage: "\(index + 1).circle")
            .frame(maxWidth: .infinity, alignment: .leading).padding(DeskUI.compact)
            .background(
              .primary.opacity(index == step ? 0.1 : 0), in: DeskUI.control)
        }.buttonStyle(VCMPressableButtonStyle()).disabled(index > 1 && slides.isEmpty)
      }
      Divider()
      ForEach(slides.indices, id: \.self) { index in
        let slide = slides[index]
        Button {
          page = index
          if step < 2 { step = 3 }
        } label: {
          VStack(alignment: .leading, spacing: 4) {
            Text("\(index + 1) · \(slide.text("role"))").font(.caption.monospacedDigit())
            Text(slide.text("headline")).lineLimit(2)
          }.frame(maxWidth: .infinity, alignment: .leading).padding(DeskUI.compact)
            .background(
              .primary.opacity(index == page ? 0.1 : 0), in: DeskUI.control)
        }.buttonStyle(VCMPressableButtonStyle())
      }
    }
  }

  @ViewBuilder private var center: some View {
    if step == 0 {
      VStack(alignment: .leading, spacing: DeskUI.panel) {
        Text("Deck idea").font(.title)
        TextField("Topic, angle and audience", text: $idea, axis: .vertical)
          .lineLimit(4...12)
        HStack {
          Button("Write manually") { step = 1 }
          Spacer()
          Button(brief.isEmpty ? "Generate brief" : "Replace brief from idea") {
            session.run(.brief) {
              let result = try await desk.api.post(
                path + "/brief",
                ["idea": .string(idea), "provider": .string(provider), "modelId": .string(modelID)])
              brief = result.text("brief")
              step = 1
              try await reload()
            }
          }.actionButton().disabled(idea.isEmpty).working(session.busy == .brief, "Writing brief")
        }
      }
    } else if step == 1 {
      VStack(alignment: .leading, spacing: DeskUI.gap) {
        Text("Markdown brief").font(.title2.weight(.semibold))
        TextEditor(text: $brief).font(.body.monospaced()).scrollContentBackground(.hidden)
          .insetPanel()
        HStack {
          Button("Save brief") { save(plan: false) }.working(session.busy == .save, "Saving brief")
          Spacer()
          Button(slides.isEmpty ? "Plan slides" : "Rebuild slides") { save(plan: true) }
            .actionButton().disabled(brief.isEmpty).working(
              session.busy == .plan, "Planning slides and checking evidence")
        }
      }
    } else {
      VStack {
        GeometryReader { frame in
          SlideCanvas(
            html: session.data.text("previewHtml"), page: page, scale: frame.size.width / 1080)
        }.aspectRatio(0.8, contentMode: .fit).clipped()
        HStack {
          Button("Previous") { page -= 1 }.disabled(page == 0)
          Text("\(page + 1) / \(slides.count)").monospacedDigit()
          Button("Next") { page += 1 }.disabled(page + 1 >= slides.count)
        }
      }
    }
  }

  private var inspector: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      AISelector(provider: $provider, modelID: $modelID)
      if !notice.isEmpty { Text(notice).textSelection(.enabled) }
      Divider()
      switch step {
      case 2: evidenceInspector
      case 3: revisions
      case 4: output
      default:
        Text(
          "The brief sets the copy and structure for all slides. Planning checks screenshots against the requested sources."
        )
        .foregroundStyle(.secondary)
      }
    }.frame(maxWidth: .infinity, alignment: .leading)
  }

  private var evidenceInspector: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      Text("Web evidence gate").font(.title3)
      if evidence.isEmpty { Text("No screenshots requested.") }
      ForEach(evidence, id: \.self) { index in
        let request = slides[index]["mockup"]["screenshotBrief"]
        Button("Slide \(index + 1) · \(missing.contains(index) ? "Upload required" : "Captured")") {
          page = index
        }
        Text(request.text("source")).font(.headline)
        Text("Show \(request.text("mustShow"))")
        Text("Hide \(request.text("mustHide"))")
        Button("Upload screenshot") { upload(index) }
          .working(session.busy == .upload(index), "Checking screenshot")
        Divider()
      }
      Button("Review slides") { step = 3 }.actionButton()
    }
  }

  private var revisions: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      Text("Revision scope").font(.headline)
      Chips(
        ["slide", "deck"], selection: $scope,
        labels: ["slide": "Slide \(page + 1)", "deck": "Entire deck"])
      TextField("Describe the change", text: $instruction, axis: .vertical).lineLimit(3...7)
      Button("Apply revision") {
        session.run(.revise) {
          let request = scope == "slide" ? "Only slide \(page + 1): \(instruction)" : instruction
          _ = try await desk.api.post(
            path + "/revise",
            [
              "instruction": .string(request), "provider": .string(provider),
              "modelId": .string(modelID),
            ])
          instruction = ""
          try await reload()
        }
      }.disabled(instruction.isEmpty).working(session.busy == .revise, "Revising slides")
      Button(missing.isEmpty ? "Continue to export" : "Resolve missing evidence") {
        step = missing.isEmpty ? 4 : 2
      }.actionButton()
      ForEach(session.data["revisionMemory"].array, id: \.self) { message in
        Divider()
        Text(message.text("instruction")).font(.headline)
        Text(message.text("summary")).foregroundStyle(.secondary)
      }
    }
  }

  private var output: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      if !missing.isEmpty { Button("Resolve missing evidence") { step = 2 } }
      Button("Export 1080x1350") {
        session.run(.export) {
          _ = try await desk.api.post(path + "/export")
          try await reload()
        }
      }.actionButton().disabled(!missing.isEmpty).working(
        session.busy == .export, "Exporting slides")
      if let file = deck["slides"].array.first {
        Button("Reveal in Finder") { reveal(file.text("path")) }
      }
      Divider()
      Text(deck.text("caption")).textSelection(.enabled)
      copyButton("caption", deck.text("caption"))
      Text(hashtags).textSelection(.enabled)
      copyButton("hashtags", hashtags)
    }
  }

  private func copyButton(_ label: String, _ value: String) -> some View {
    Button(copied == label ? "Copied \(label)" : "Copy \(label)") {
      NSPasteboard.general.clearContents()
      NSPasteboard.general.setString(value, forType: .string)
      copied = label
    }
  }

  private func reload() async throws {
    session.data = try await desk.api.get(path)
    page = max(0, min(page, slides.count - 1))
    copied = ""
  }

  private func save(plan: Bool) {
    session.run(plan ? .plan : .save) {
      _ = try await desk.api.patch(
        path,
        ["briefMd": .string(brief), "provider": .string(provider), "modelId": .string(modelID)])
      if plan {
        _ = try await desk.api.post(
          path + "/plan",
          ["briefMd": .string(brief), "provider": .string(provider), "modelId": .string(modelID)])
      }
      try await reload()
      if plan {
        step = 2
        page = missing.first ?? 0
      }
      notice = plan ? "" : "Brief saved"
    }
  }

  private func upload(_ index: Int) {
    guard let url = pickFile([.png, .jpeg, .webP]) else { return }
    session.run(.upload(index)) {
      let content = try await Task.detached {
        let mime = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "image/png"
        return "data:\(mime);base64," + (try Data(contentsOf: url)).base64EncodedString()
      }.value
      let result = try await desk.api.post(
        path + "/evidence", ["slideIndex": .number(Double(index)), "dataUrl": .string(content)])
      notice = result.text("warning")
      try await reload()
      page = index
    }
  }
}

private struct SlideCanvas: NSViewRepresentable {
  let html: String
  let page: Int
  let scale: CGFloat
  final class Coordinator {
    var source = ""
    var page = -1
  }
  func makeCoordinator() -> Coordinator { Coordinator() }
  func makeNSView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    config.defaultWebpagePreferences.allowsContentJavaScript = false
    return PreviewWebView(frame: .zero, configuration: config)
  }
  func updateNSView(_ view: WKWebView, context: Context) {
    if scale > 0, view.pageZoom != scale { view.pageZoom = scale }
    let cache = context.coordinator
    guard cache.source != html || cache.page != page else { return }
    cache.source = html
    cache.page = page
    let style = """
      <style>
      html,body { margin:0!important; padding:0!important; overflow:hidden!important; }
      body { width:1080px!important; height:1350px!important; transform-origin:0 0; }
      section:not(:nth-of-type(\(page + 1))) { display:none!important; }
      section { margin:0!important; }
      </style>
      """
    view.loadHTMLString(html + style, baseURL: nil)
  }
}
