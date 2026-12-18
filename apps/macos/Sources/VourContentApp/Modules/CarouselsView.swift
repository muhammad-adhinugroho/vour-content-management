import SwiftUI
import VourContentCore

struct CarouselsView: View {
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var idea = ""
  @State private var modelID = ""
  @State private var provider = "local-claude"

  var body: some View {
    DeskPage(title: "Carousels", session: session) {
      VStack(alignment: .leading, spacing: DeskUI.gap) {
        Text("@vourdev · 32 mockups").font(.title3)
        TextField("What is the deck about?", text: $idea, axis: .vertical).lineLimit(2...5)

        AISelector(provider: $provider, modelID: $modelID)
        HStack {
          Button("Try a sample") { create(true) }.working(
            session.busy == .createDeck(true), "Creating sample")
          Spacer()
          Button("Create deck") { create(false) }.actionButton().disabled(idea.isEmpty)
            .working(session.busy == .createDeck(false), "Creating deck")
        }
        .disabled(session.blocked)
      }.insetPanel().disabled(session.busy != nil)
      Text("Your decks").font(.title2.weight(.semibold))
      if session.loading {
        LoadingRows(compact: true)
      } else if session.data["carousels"].array.isEmpty {
        Text("No decks yet. Create one above.").foregroundStyle(.secondary)
      }
      LazyVStack(spacing: DeskUI.gap) {
        ForEach(session.data["carousels"].array, id: \.rowID) { row in
          Button {
            desk.open(row.rowID, video: false)
          } label: {
            HStack {
              Image(systemName: "square.stack").padding(.trailing, 8)
              Text(row.text("title")).font(.headline)
              Spacer()
              Text("\(row["slideCount"].int) slides · \(row.text("status"))").foregroundStyle(
                .secondary)
              Image(systemName: "chevron.right")
            }.contentShape(Rectangle())
          }.buttonStyle(VCMPressableButtonStyle())
          Divider()
        }
      }
    }.moduleLoad(session) { session.data = try await desk.api.get("/api/carousels") }
  }

  private func create(_ sample: Bool) {
    session.run(.createDeck(sample)) {
      let row = try await desk.api.post(
        "/api/carousels",
        [
          "sample": .bool(sample), "title": .string(idea), "provider": .string(provider),
          "modelId": .string(modelID),
        ])
      desk.open(row.rowID, video: false)
    }
  }
}
