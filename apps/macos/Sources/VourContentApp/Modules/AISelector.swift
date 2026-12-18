import SwiftUI
import VourContentCore

struct AISelector: View {
  @Environment(Workstation.self) private var desk
  @Binding var provider: String
  @Binding var modelID: String
  var agentOnly = false
  @State private var rows: [JSON]?
  private var catalog: [JSON] {
    (rows ?? desk.cachedProviders).filter { !agentOnly || $0.text("kind").hasPrefix("local-") }
  }
  @State private var providersOpen = false
  @State private var modelsOpen = false
  @State private var error = ""
  @State private var requesting = true
  private var loading: Bool { requesting && (rows != nil || desk.cachedProviders.isEmpty) }

  private func key(_ row: JSON) -> String {
    agentOnly ? String(row.text("kind").dropFirst(6)) : row.text("kind")
  }
  private var current: JSON { catalog.first { key($0) == provider } ?? .null }
  private var options: [JSON] { current["options"].array }
  private var freeOnly: Bool { provider == "opencode" || provider == "local-opencode" }
  private var selected: JSON {
    options.first { row in
      (row.text("id") == modelID && !row["requiresVariant"].bool)
        || row["variants"].array.contains { $0.text("selection") == modelID }
    } ?? .null
  }
  private var modelLabel: String {
    if selected != .null { return selected.text("name") }
    if freeOnly { return "Choose free model" }
    return modelID.isEmpty ? "Default" : modelID
  }
  private var detail: String {
    guard current["available"].bool else { return current.text("source") }
    if freeOnly && selected == .null {
      return modelID.isEmpty
        ? "Free tier only · Choose a model" : "Previous model blocked · Choose a free model"
    }
    guard selected != .null else {
      return current.text("source") + (modelID.isEmpty ? " · Provider default" : " · Custom ID")
    }
    let variant = selected["variants"].array.first { $0.text("selection") == modelID }
    let effort = variant.map { effortLabel($0.text("id")) } ?? "Default"
    let info = selected["variants"].array.isEmpty ? "No variants" : "Thinking effort · " + effort
    return (freeOnly ? "Free tier · " : "") + info
  }

  var body: some View {
    VStack(alignment: .leading, spacing: DeskUI.compact) {
      HStack(spacing: DeskUI.compact) {
        field("Provider", current == .null ? provider.capitalized : current.text("label")) {
          providersOpen = true
        }.disabled(catalog.isEmpty).deskPopover(isPresented: $providersOpen) {
          VStack(alignment: .leading, spacing: DeskUI.compact) {
            Text("AI provider").font(.headline)
            ForEach(catalog, id: \.self) { row in
              Button {
                if provider != key(row) {
                  modelID = row["freeOnly"].bool ? row["options"].array.first?.text("id") ?? "" : ""
                }
                provider = key(row)
                providersOpen = false
              } label: {
                HStack {
                  VStack(alignment: .leading) {
                    Text(row.text("label"))
                    Text(row.text("source")).font(.caption).foregroundStyle(.secondary)
                  }
                  Spacer()
                  if key(row) == provider { Image(systemName: "checkmark") }
                }.contentShape(Rectangle())
              }.buttonStyle(.plain).disabled(!row["available"].bool)
            }
            Text(
              "Detection checks installation and configuration. Account access is checked on use."
            )
            .font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
          }.padding(DeskUI.panel).frame(width: 300)
        }
        field("Model", modelLabel) { modelsOpen = true }
          .disabled(!current["available"].bool)
          .deskPopover(isPresented: $modelsOpen) {
            ModelPanel(provider: current, selection: modelID, initial: selected) { value in
              modelID = value
              modelsOpen = false
            }
          }
      }
      HStack(spacing: DeskUI.compact) {
        if loading {
          ProgressView().controlSize(.mini).accessibilityHidden(true)
          Text(catalog.isEmpty ? "Checking providers…" : "Refreshing models…")
        } else {
          Text(error.isEmpty ? detail : error)
          Button {
            Task { await load(refresh: true) }
          } label: {
            Image(systemName: "arrow.clockwise")
          }
          .buttonStyle(.plain).help("Refresh providers and models")
        }
      }.font(.caption).foregroundStyle(.secondary).frame(minHeight: 16)
    }.task { await load() }
  }

  private func field(_ label: String, _ value: String, action: @escaping () -> Void) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(label).font(.caption).foregroundStyle(.secondary)
      if loading && catalog.isEmpty {
        LoadingPlaceholder(label: "Loading " + label) {
          SkeletonBar(height: DeskUI.controlHeight)
        }
      } else {
        Button(action: action) {
          HStack {
            Text(value).lineLimit(1).truncationMode(.middle)
            Spacer(minLength: 0)
            Image(systemName: "chevron.down").font(.caption)
          }.frame(maxWidth: .infinity).contentShape(Rectangle())
        }.help(value).accessibilityLabel(label + ", " + value)
      }
    }.frame(maxWidth: .infinity)
  }

  private func load(refresh: Bool = false) async {
    requesting = true
    defer { requesting = false }
    do {
      rows = try await desk.providers(refresh: refresh)
      error = ""
    } catch { if !Task.isCancelled { self.error = "Model list unavailable. Retry" } }
  }
}

private func effortLabel(_ id: String) -> String {
  id == "xhigh" ? "Extra High" : id.replacingOccurrences(of: "-", with: " ").capitalized
}

struct ModelPanel: View {
  let provider: JSON
  let selection: String
  let initial: JSON
  let choose: (String) -> Void
  @State private var query = ""
  @State private var focused: JSON = .null

  private var freeOnly: Bool { provider["freeOnly"].bool }
  private var search: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }
  private var allowCustom: Bool { !freeOnly && provider.text("kind") != "omniroute" }
  private var matches: [JSON] {
    provider["options"].array.filter { row in
      search.isEmpty
        || (row.text("name") + " " + row.text("id")).localizedCaseInsensitiveContains(search)
    }
  }
  private var active: JSON {
    let candidate = focused == .null ? initial : focused
    return matches.contains(candidate) ? candidate : matches.first ?? .null
  }
  private var variants: [JSON] { active["variants"].array }
  private var customAllowed: Bool {
    allowCustom && search.wholeMatch(of: /[a-zA-Z0-9][a-zA-Z0-9_.:\/+-]{0,159}/) != nil
      && !matches.contains { $0.text("id") == search }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: DeskUI.gap) {
      HStack {
        Text(provider.text("label")).font(.headline)
        Spacer()
        Text(provider.text("source")).font(.caption.weight(.medium))
          .foregroundStyle(freeOnly ? Color.green : Color.secondary)
      }
      TextField(allowCustom ? "Search models or enter an ID" : "Search models", text: $query)
      HStack(alignment: .top, spacing: DeskUI.gap) {
        ScrollView {
          LazyVStack(alignment: .leading, spacing: 4) {
            if !freeOnly && search.isEmpty {
              choice("Provider default", "Use the CLI or route settings", "", "", false)
            }
            ForEach(matches, id: \.self) { model in
              Button {
                if model["variants"].array.isEmpty {
                  choose(model.text("id"))
                } else {
                  focused = model
                }
              } label: {
                HStack(spacing: DeskUI.compact) {
                  VStack(alignment: .leading, spacing: 4) {
                    Text(model.text("name")).fontWeight(.medium)
                    Text(model.text("description")).foregroundStyle(.secondary).font(.caption)
                      .fixedSize(horizontal: false, vertical: true)
                  }
                  Spacer(minLength: 2)
                  if model == initial {
                    Image(systemName: "checkmark").foregroundStyle(Color.accentColor)
                  }
                  if !model["variants"].array.isEmpty {
                    Image(systemName: "chevron.right").font(.caption)
                  }
                }.padding(10).background(
                  model == active ? Color.primary.opacity(0.09) : .clear, in: DeskUI.control
                )
                .contentShape(Rectangle())
              }.buttonStyle(.plain).help(model.text("id"))
            }
            if customAllowed { choice("Use custom ID", search, search, "", false) }
            if matches.isEmpty && !customAllowed {
              Text(freeOnly ? "No matching free models" : "No matching models").foregroundStyle(
                .secondary)
            }
          }
        }.frame(width: 285)
        Divider()
        ScrollView {
          VStack(alignment: .leading, spacing: 4) {
            Text("Thinking effort").font(.headline)
            Text(active.text("name")).fontWeight(.medium).foregroundStyle(.secondary)
            if variants.isEmpty {
              Text(
                active == .null
                  ? "Choose a listed model." : "This model has no selectable effort levels."
              )
              .foregroundStyle(.secondary)
            } else {
              Text("Higher effort can take longer and use more of your quota.")
                .font(.caption).foregroundStyle(.secondary).fixedSize(
                  horizontal: false, vertical: true)
              if !active["requiresVariant"].bool {
                choice(freeOnly ? "Model default" : "Default", "", active.text("id"), "", false)
              }
              ForEach(variants, id: \.self) { variant in
                let id = variant.text("id")
                choice(
                  effortLabel(id), "", variant.text("selection"),
                  id, id == active.text("recommended")
                )
                .help(
                  variant.text("description").isEmpty
                    ? variant.text("selection") : variant.text("description"))
              }
            }
          }.frame(maxWidth: .infinity, alignment: .leading)
        }.frame(width: 228)
      }.frame(height: 332)
    }.padding(DeskUI.panel)
  }

  private func choice(
    _ title: String, _ description: String, _ value: String, _ level: String, _ recommended: Bool
  ) -> some View {
    Button {
      choose(value)
    } label: {
      VStack(alignment: .leading, spacing: 3) {
        HStack {
          Text(title).fontWeight(.medium)
          if recommended { Text("Recommended").font(.caption2).foregroundStyle(.secondary) }
          if level == "max" {
            Image(systemName: "clock").foregroundStyle(.orange).help("Highest effort")
          }
          Spacer()
          if selection == value {
            Image(systemName: "checkmark").foregroundStyle(Color.accentColor)
          }
        }
        if !description.isEmpty {
          Text(description).font(.caption).foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
        }
      }.padding(.horizontal, 8).padding(.vertical, 6).background(
        selection == value ? Color.primary.opacity(0.08) : .clear, in: DeskUI.control
      )
      .contentShape(Rectangle())
    }.buttonStyle(.plain)
  }
}
