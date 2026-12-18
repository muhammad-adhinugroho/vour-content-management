import SwiftUI
import VourContentCore

struct ProviderChips: View {
  let providers: [JSON]
  @Binding var provider: String
  var body: some View {
    let labels = Dictionary(
      uniqueKeysWithValues: providers.map { row in
        (row.text("kind"), row.text("label") + (row["available"].bool ? "" : " (offline)"))
      })
    Chips(providers.map { row in row.text("kind") }, selection: $provider, labels: labels)
  }
}

struct CarouselsView: View {
  @Environment(Workstation.self) private var desk
  @State private var session = ModuleSession()
  @State private var idea = ""
  @State private var provider = "local-claude"

  var body: some View {
    DeskPage(title: "Carousels", session: session) {
      VStack(alignment: .leading, spacing: 14) {
        Text("@vourdev · 32 mockups").font(.title3)
        TextField("What is the deck about?", text: $idea, axis: .vertical).lineLimit(2...5)
          .textFieldStyle(.roundedBorder)
        Text("AI provider").font(.headline)
        ProviderChips(providers: session.data["providers"].array, provider: $provider)
        HStack {
          Button("Try a sample") { create(true) }
          Spacer()
          Button("Create deck") { create(false) }.actionButton().disabled(idea.isEmpty)
        }
      }.insetPanel()
      Text("Your decks").font(.title2)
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
    }.onAppear { session.run { session.data = try await desk.api.get("/api/carousels") } }
  }

  private func create(_ sample: Bool) {
    session.run("Creating deck") {
      let row = try await desk.api.post(
        "/api/carousels",
        ["sample": .bool(sample), "title": .string(idea), "provider": .string(provider)])
      desk.open(row.rowID, video: false)
    }
  }
}
