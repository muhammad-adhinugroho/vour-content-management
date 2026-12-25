import SwiftUI
import VourContentCore

extension Notification.Name {
  static let studioCommand = Notification.Name("StudioCommand")
}

extension FocusedValues {
  @Entry var editingStudioText: Bool?
}

extension View {
  func studioTextField() -> some View {
    focusedValue(\.editingStudioText, true)
  }
}

@main
struct VourContentApp: App {
  @State private var manager = EngineProcessManager()
  @State private var desk = Workstation()
  @FocusedValue(\.editingStudioText) private var editingText
  @AppStorage("vcm.theme") private var theme = "dark"

  var body: some Scene {
    Window("Vour Content", id: "main") {
      AppShellView(theme: $theme)
        .environment(manager)
        .environment(desk)
        .preferredColorScheme(theme == "dark" ? .dark : .light)
        .frame(minWidth: 1100, minHeight: 700)
        .onReceive(
          NotificationCenter.default.publisher(for: NSApplication.willTerminateNotification)
        ) { _ in
          manager.stop()
        }
    }
    .windowStyle(.hiddenTitleBar)
    .defaultSize(width: 1420, height: 900)
    .commands {
      CommandMenu("Video") {
        command("Play / Pause", "play", .space)
        command("Circle", "circle", "c")
        command("Split", "split", "b", .command)
        command("Delete segment", "delete", .delete)
        command("Fullscreen preview", "fullscreen", "f")
        command("Zoom in", "zoomIn", "=", .command)
        command("Zoom out", "zoomOut", "-", .command)
        command("Fit timeline", "zoomFit", "0", .command)
      }
    }
  }

  private func command(
    _ label: String, _ name: String, _ key: KeyEquivalent, _ modifiers: EventModifiers = []
  ) -> some View {
    Button(label) {
      NotificationCenter.default.post(name: .studioCommand, object: name)
    }
    .keyboardShortcut(key, modifiers: modifiers)
    .disabled(desk.videoID == nil || editingText == true)
  }
}
