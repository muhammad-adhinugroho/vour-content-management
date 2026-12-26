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
      CommandGroup(replacing: .saveItem) {
        Button("Save") {
          NotificationCenter.default.post(name: .studioCommand, object: "save")
        }
        .keyboardShortcut("s", modifiers: .command)
        .disabled(desk.videoID == nil)
      }
      CommandGroup(replacing: .undoRedo) {
        Button("Undo") {
          if shouldRouteTimelineClipboard {
            NotificationCenter.default.post(name: .studioCommand, object: "undo")
          } else {
            NSApp.sendAction(Selector(("undo:")), to: nil, from: nil)
          }
        }
        .keyboardShortcut("z", modifiers: .command)

        Button("Redo") {
          if shouldRouteTimelineClipboard {
            NotificationCenter.default.post(name: .studioCommand, object: "redo")
          } else {
            NSApp.sendAction(Selector(("redo:")), to: nil, from: nil)
          }
        }
        .keyboardShortcut("z", modifiers: [.command, .shift])
      }
      CommandGroup(replacing: .pasteboard) {
        Button("Cut") {
          NSApp.sendAction(#selector(NSText.cut(_:)), to: nil, from: nil)
        }
        .keyboardShortcut("x", modifiers: .command)

        Button("Copy") {
          if shouldRouteTimelineClipboard {
            NotificationCenter.default.post(name: .studioCommand, object: "copy")
          } else {
            NSApp.sendAction(#selector(NSText.copy(_:)), to: nil, from: nil)
          }
        }
        .keyboardShortcut("c", modifiers: .command)

        Button("Paste") {
          if shouldRouteTimelineClipboard {
            NotificationCenter.default.post(name: .studioCommand, object: "paste")
          } else {
            NSApp.sendAction(#selector(NSText.paste(_:)), to: nil, from: nil)
          }
        }
        .keyboardShortcut("v", modifiers: .command)

        Button("Select All") {
          NSApp.sendAction(#selector(NSText.selectAll(_:)), to: nil, from: nil)
        }
        .keyboardShortcut("a", modifiers: .command)
      }
      CommandMenu("Video") {
        command("Play / Pause", "play", .space)
        command("Circle", "circle", "c")
        command("Split", "split", "b", .command)
        command("Duplicate clip", "duplicate", "d", .command)
        command("Delete segment", "delete", .delete)
        command("Fullscreen preview", "fullscreen", "f")
        command("Zoom in", "zoomIn", "=", .command)
        command("Zoom out", "zoomOut", "-", .command)
        command("Fit timeline", "zoomFit", "0", .command)
      }
    }
  }

  private var shouldRouteTimelineClipboard: Bool {
    desk.videoID != nil && editingText != true && !(NSApp.keyWindow?.firstResponder is NSTextView)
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
