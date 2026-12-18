import SwiftUI
import VourContentCore

struct TopicsView: View {
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var filter = "all"
  @State private var title = ""
  @State private var category = "evergreen"
  @State private var format = "both"
  @State private var notes = ""
  @State private var provider = "local-claude"
  @State private var modelID = ""
  @State private var offline = false
  @State private var result = ""
  @State private var deleting: String?

  var body: some View {
    DeskPage(title: "Topics & Scripts", session: session) {
      VStack(alignment: .leading, spacing: DeskUI.gap) {
        TextField("What do you want to cover?", text: $title)
        HStack {
          Text("Category").frame(width: 70, alignment: .leading)
          Chips(["evergreen", "trending", "personal", "product"], selection: $category)
        }
        HStack {
          Text("Format").frame(width: 70, alignment: .leading)
          Chips(["both", "video", "carousel"], selection: $format)
          Spacer()
          Button("Add topic") {
            session.run(.addTopic) {
              _ = try await desk.api.post(
                "/api/topics",
                [
                  "title": .string(title), "category": .string(category),
                  "formatTarget": .string(format),
                ])
              title = ""
              filter = "all"
              try await refresh()
            }
          }.actionButton().working(session.busy == .addTopic, "Adding topic").disabled(
            title.isEmpty || session.blocked)
        }
        DisclosureGroup("Extract ideas from research notes") {
          if !offline { AISelector(provider: $provider, modelID: $modelID) }
          TextField("Paste notes", text: $notes, axis: .vertical).lineLimit(5...10)
          HStack {
            Toggle("Offline", isOn: $offline)
            Text(result)
            Spacer()
            Button("Extract topics") {
              session.run(.extract) {
                let response = try await desk.api.post(
                  "/api/topics/extract-notes",
                  [
                    "rawNotes": .string(notes), "offline": .bool(offline),
                    "provider": .string(provider), "modelId": .string(modelID),
                  ])
                result = "\(response["count"].int) new topics"
                filter = "pending_review"
                try await refresh()
              }
            }.working(session.busy == .extract, "Extracting ideas").disabled(
              notes.count < 10 || session.blocked)
          }
        }
      }.insetPanel().disabled(session.busy == .extract || session.busy == .addTopic)
      Chips(["all", "pending_review", "idea", "queued", "published"], selection: $filter)
      let rows = session.data["topics"].array.filter { topic in
        filter == "all" || topic.text("status") == filter
      }
      if session.loading {
        LoadingRows()
      } else if rows.isEmpty {
        Text("No matching topics. Add one above or change the filter.")
      }
      LazyVStack(alignment: .leading, spacing: DeskUI.gap) {
        ForEach(rows, id: \.rowID) { topic in
          Divider()
          topicRow(topic).disabled(session.blocked)
        }
      }
    }.moduleLoad(session) { try await refresh() }
      .alert(
        "Delete this topic?",
        isPresented: Binding(
          get: { deleting != nil }, set: { visible in if !visible { deleting = nil } })
      ) {
        Button("Cancel", role: .cancel) {}
        Button("Delete", role: .destructive) {
          guard let id = deleting else { return }
          session.run(.topic(id)) {
            _ = try await desk.api.delete("/api/topics/" + id)
            try await refresh()
          }
        }
      }
  }

  private func topicRow(_ topic: JSON) -> some View {
    VStack(alignment: .leading, spacing: DeskUI.compact) {
      Text(topic.text("title")).font(.title3.weight(.medium))
      ForEach(["description", "angle"], id: \.self) { field in
        if !topic.text(field).isEmpty { Text(topic.text(field)).textSelection(.enabled) }
      }
      HStack {
        Text(
          [topic.text("category"), topic.text("formatTarget"), topic.text("status")].joined(
            separator: " · ")
        ).foregroundStyle(.secondary)
        Spacer()
        if session.busy == .topic(topic.rowID) {
          ProgressView().controlSize(.small).accessibilityLabel("Updating topic")
        }
        if topic.text("status") == "pending_review" {
          Button("Approve") { update(topic, "idea") }
        } else if topic.text("status") == "idea" {
          Button("Queue") { update(topic, "queued") }
        }
        Button("Video edit") { launch(topic, "video") }
        Button("Carousel") { launch(topic, "carousel") }
        Button("Delete", systemImage: "trash") { deleting = topic.rowID }.labelStyle(.iconOnly)
      }
    }
  }

  private func refresh() async throws { session.data = try await desk.api.get("/api/topics") }
  private func update(_ topic: JSON, _ status: String) {
    session.run(.topic(topic.rowID)) {
      _ = try await desk.api.patch("/api/topics/" + topic.rowID, ["status": .string(status)])
      try await refresh()
    }
  }
  private func launch(_ topic: JSON, _ target: String) {
    session.run(.topic(topic.rowID)) {
      let project = try await desk.api.post(
        "/api/topics/\(topic.rowID)/launch", ["target": .string(target)])
      desk.open(project.rowID, video: target == "video")
    }
  }
}
