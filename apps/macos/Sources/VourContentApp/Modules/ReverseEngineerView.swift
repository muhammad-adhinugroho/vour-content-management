import SwiftUI
import VourContentCore

struct ReverseEngineerView: View {
  @Environment(Workstation.self) private var desk
  @Environment(EngineProcessManager.self) private var manager
  @State private var session = ModuleSession()
  @State private var modelID = ""
  @State private var agent = "claude"
  @State private var base = "auto"
  @State private var urls = ""
  @State private var name = ""
  @State private var reference: URL?
  @State private var test: URL?
  @State private var checkpoint = true
  @State private var selected = ""
  @State private var jobs = [JSON]()
  @State private var expanded = false
  private let path = "/api/reverse-engineer"
  private var job: JSON { jobs.first { item in item.rowID == selected } ?? jobs.first ?? .null }

  var body: some View {
    DeskPage(title: "Reverse Engineer", session: session) {
      VStack(alignment: .leading, spacing: DeskUI.gap) {
        TextField("Style name", text: $name)
        TextField("Pinterest, TikTok or YouTube URLs, one per line", text: $urls, axis: .vertical)
          .lineLimit(2...6)
        HStack {
          Button(reference?.lastPathComponent ?? "Browse video file") {
            reference = pickFile([.movie])
          }
          if reference != nil { Button("Remove") { reference = nil } }
          Spacer()
          Button(test?.lastPathComponent ?? "Add test take") { test = pickFile([.movie]) }
          if test != nil { Button("Remove") { test = nil } }
        }
        Text("Base editor").font(.headline)
        Chips(
          ["auto", "graphite", "lightbox", "eclipse", "cortex", "amethyst", "skylight"],
          selection: $base)
        AISelector(provider: $agent, modelID: $modelID, agentOnly: true)
        HStack {
          Toggle("Pause for checkpoint approval", isOn: $checkpoint)
          Spacer()
          Button("Study references") { submit() }.actionButton()
            .working(session.busy == .submit, "Starting study").disabled(session.blocked).disabled(
              reference == nil && urls.isEmpty)
        }
      }.insetPanel().disabled(session.busy == .submit)
      if session.loading { LoadingRows(count: 3) }
      if !jobs.isEmpty {
        ScrollView(.horizontal) {
          HStack {
            ForEach(jobs, id: \.rowID) { item in
              Button(item.text("styleName")) { selected = item.rowID }
                .fontWeight(job.rowID == item.rowID ? .bold : .regular)
            }
          }
        }
      }
      HStack(alignment: .top, spacing: DeskUI.section) {
        VStack(alignment: .leading, spacing: DeskUI.panel) {
          ForEach(session.data["steps"].array, id: \.self) { step in
            let number = step["step"].int
            let done = number < job["stage"].int || job.text("status") == "completed"
            Label(
              step.text("title"), systemImage: done ? "checkmark.circle.fill" : "\(number).circle"
            )
            .foregroundStyle(number <= job["stage"].int ? .primary : .secondary)
            .help(step.text("desc"))
          }
        }.frame(width: 202, alignment: .leading)
        if !job.rowID.isEmpty { study }
      }
    }
    .onAppear {
      manager.onSSEEvent = { event, data in
        guard event == "reverse-engineer",
          let message = try? JSONDecoder().decode(JSON.self, from: data)
        else { return }
        merge(message["payload"])
      }
    }
    .moduleLoad(session) {
      session.data = try await desk.api.get(path)
      for item in session.data["jobs"].array.reversed() { merge(item) }
    }
    .onDisappear { manager.onSSEEvent = nil }
  }

  private var study: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      Text(job.text("styleName") + " · " + job.text("status")).font(.title2.weight(.semibold))
      Text(
        job.text("baseEngine") + " · " + job.text("agent")
          + (job.text("modelId").isEmpty ? "" : " · " + job.text("modelId"))
      ).foregroundStyle(.secondary)
      if !job.text("cutSheetUrl").isEmpty {
        Button {
          expanded.toggle()
        } label: {
          AsyncImage(url: URL(string: job.text("cutSheetUrl"), relativeTo: manager.baseURL)) {
            phase in
            if let image = phase.image {
              image.resizable().scaledToFit()
            } else if phase.error != nil {
              Label("Preview unavailable", systemImage: "photo")
            } else {
              LoadingPlaceholder(label: "Loading cut sheet") { SkeletonBar(height: 220) }
            }
          }.frame(maxHeight: expanded ? nil : 240)
        }.buttonStyle(.plain).help("Toggle full cut sheet")
      }
      Text(job.text("studySummary")).textSelection(.enabled)
      ForEach(job["signatureMoves"].array, id: \.self) { move in Text(move.string) }
      if job.text("status") == "checkpoint" {
        Button("Approve checkpoint") {
          session.run(.approve) {
            merge(try await desk.api.post(path + "/" + job.rowID + "/approve")["job"])
          }
        }.actionButton().working(session.busy == .approve, "Approving checkpoint").disabled(
          session.blocked)
      }
      let score = job["scorecard"]
      if !score["checks"].array.isEmpty {
        Text(
          "Scorecard · \(score["passed"].int)/\(score["total"].int) matched (\(score["scorePct"].int)%)"
        ).font(.headline)
        ForEach(score["checks"].array, id: \.self) { check in
          Label(
            "\(check.text("metric")) · target \(metric(check["target"])) · actual \(metric(check["actual"]))",
            systemImage: check["pass"].bool ? "checkmark.circle" : "xmark.circle")
        }
      }
      Text(job["logs"].array.suffix(6).map(\.string).joined(separator: "\n"))
        .font(.caption.monospaced()).textSelection(.enabled)
      Button("Reveal in Finder") { reveal(job.text("workDir")) }
    }.frame(maxWidth: .infinity, alignment: .leading)
  }

  private func metric(_ value: JSON) -> String {
    if case .string(let text) = value { return text }
    return (try? JSONEncoder().encode(value)).map { data in String(decoding: data, as: UTF8.self) }
      ?? ""
  }

  private func merge(_ item: JSON) {
    guard !item.rowID.isEmpty else { return }
    if let index = jobs.firstIndex(where: { old in old.rowID == item.rowID }) {
      if jobs[index]["updatedAt"].double <= item["updatedAt"].double { jobs[index] = item }
    } else {
      jobs.insert(item, at: 0)
    }
  }

  private func submit() {
    session.run(.submit) {
      var files = [String: URL]()
      files["refFile"] = reference
      files["testTake"] = test
      let fields = [
        "refsText": urls, "agent": agent, "modelId": modelID, "baseEngine": base, "styleName": name,
        "showPlanFirst": String(checkpoint),
      ]
      let item = try await desk.api.upload(path, fields: fields, files: files)["job"]
      merge(item)
      selected = item.rowID
    }
  }
}
