import SwiftUI
import VourContentCore

struct ReverseEngineerView: View {
  @Environment(Workstation.self) private var desk
  @Environment(EngineProcessManager.self) private var manager
  @Environment(\.colorScheme) private var scheme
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
  private var colors: VCMTheme { scheme == .dark ? .dark : .light }

  var body: some View {
    DeskPage(title: "Reverse Engineer", session: session) {
      HStack(alignment: .top, spacing: DeskUI.section) {
        howItWorksColumn
          .frame(maxWidth: .infinity, alignment: .leading)
        learnAnEditCard
          .frame(width: 410, alignment: .topLeading)
      }

      if !jobs.isEmpty {
        VStack(alignment: .leading, spacing: DeskUI.gap) {
          EyebrowLabel("Studies")
          ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: DeskUI.compact) {
              ForEach(jobs, id: \.rowID) { item in
                let active = job.rowID == item.rowID
                Button(item.text("styleName").isEmpty ? "Untitled study" : item.text("styleName")) {
                  selected = item.rowID
                }
                .buttonStyle(DeskButtonStyle(primary: active))
              }
            }
          }
          if !job.rowID.isEmpty { study.insetPanel() }
        }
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

  private var howItWorksColumn: some View {
    let steps = session.data["steps"].array
    return VStack(alignment: .leading, spacing: DeskUI.gap) {
      Text("How it works")
        .font(.system(size: 20, weight: .semibold))
        .foregroundStyle(colors.fg)

      if session.loading {
        LoadingRows(count: 5)
          .insetPanel()
      } else {
        VStack(alignment: .leading, spacing: 0) {
          ForEach(Array(steps.enumerated()), id: \.offset) { index, step in
            let number = step["step"].int
            let hasJob = !job.rowID.isEmpty
            let done = hasJob && (number < job["stage"].int || job.text("status") == "completed")
            let current = hasJob && number == job["stage"].int && job.text("status") != "completed"
            HStack(alignment: .top, spacing: 14) {
              ZStack {
                Circle()
                  .fill(done ? colors.accent : colors.card)
                Circle()
                  .strokeBorder(current ? colors.lineStrong : colors.border)
                if done {
                  Image(systemName: "checkmark")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundStyle(colors.onAccent)
                } else {
                  Text("\(number)")
                    .font(.system(size: 11.5, weight: .medium).monospacedDigit())
                    .foregroundStyle(current ? colors.fg : colors.muted)
                }
              }
              .frame(width: 24, height: 24)
              .padding(.top, 1)

              VStack(alignment: .leading, spacing: 5) {
                Text(step.text("title"))
                  .font(.system(size: 14, weight: .semibold))
                  .foregroundStyle(colors.fg)
                if !step.text("desc").isEmpty {
                  Text(step.text("desc"))
                    .font(.system(size: 13))
                    .foregroundStyle(colors.muted)
                    .lineSpacing(2.5)
                    .fixedSize(horizontal: false, vertical: true)
                }
              }
              .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 16)

            if index + 1 < steps.count {
              Divider().overlay(colors.border)
            }
          }
        }
        .background(colors.panel, in: DeskUI.surface)
        .overlay(DeskUI.surface.strokeBorder(colors.border).allowsHitTesting(false))
      }
    }
  }

  private var learnAnEditCard: some View {
    VStack(alignment: .leading, spacing: 16) {
      VStack(alignment: .leading, spacing: 6) {
        EyebrowLabel("In the app")
        Text("Learn an edit")
          .font(.system(size: 19, weight: .semibold))
          .foregroundStyle(colors.fg)
        Text(
          "Paste one to five videos whose edit you want. It studies them, builds your new style on an editor you already have, and scores a test edit."
        )
        .font(.system(size: 13))
        .foregroundStyle(colors.muted)
        .lineSpacing(2)
        .fixedSize(horizontal: false, vertical: true)
      }

      VStack(alignment: .leading, spacing: 6) {
        HStack {
          EyebrowLabel("Reference videos")
          Spacer()
          Button(reference?.lastPathComponent ?? "Browse video file") {
            reference = pickFile([.movie])
          }
          .buttonStyle(.plain)
          .font(.system(size: 11.5, weight: .medium))
          .foregroundStyle(colors.muted)
          if reference != nil {
            Button("Remove") { reference = nil }
              .buttonStyle(.plain)
              .font(.system(size: 11.5, weight: .medium))
              .foregroundStyle(colors.bad)
          }
        }
        TextField("Pinterest, TikTok or YouTube URLs, one per line", text: $urls, axis: .vertical)
          .lineLimit(3...6)
      }

      VStack(alignment: .leading, spacing: 6) {
        EyebrowLabel("Name your style (optional)")
        TextField("Graphite", text: $name)
      }

      VStack(alignment: .leading, spacing: 6) {
        EyebrowLabel("A take of you (optional)")
        HStack(spacing: DeskUI.compact) {
          Button {
            test = pickFile([.movie])
          } label: {
            Text(test?.lastPathComponent ?? "Choose a recording to test on")
              .frame(maxWidth: .infinity)
          }
          if test != nil {
            Button("Remove") { test = nil }
              .controlSize(.small)
          }
        }
      }

      VStack(alignment: .leading, spacing: 6) {
        EyebrowLabel("Base editor")
        Chips(
          ["auto", "graphite", "lightbox", "eclipse", "amethyst", "skylight"],
          selection: $base)
      }

      VStack(alignment: .leading, spacing: 6) {
        EyebrowLabel("Your AI")
        AISelector(provider: $agent, modelID: $modelID, agentOnly: true)
      }

      Toggle("Show me the plan first", isOn: $checkpoint)
        .font(.system(size: 13))

      Button {
        submit()
      } label: {
        Label("Make it here", systemImage: "play")
          .frame(maxWidth: .infinity)
      }
      .actionButton()
      .working(session.busy == .submit, "Starting study")
      .disabled(session.blocked || (reference == nil && urls.isEmpty))

      Text("Runs on this computer with your own plan. You follow every step in Edits.")
        .font(.system(size: 11.5))
        .foregroundStyle(colors.muted)
        .fixedSize(horizontal: false, vertical: true)
    }
    .padding(20)
    .background(colors.panel, in: DeskUI.surface)
    .overlay(DeskUI.surface.strokeBorder(colors.border).allowsHitTesting(false))
    .disabled(session.busy == .submit)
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
