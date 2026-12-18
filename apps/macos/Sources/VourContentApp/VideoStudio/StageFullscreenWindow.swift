import SwiftUI

private final class StageWindow: NSWindow {
  override var canBecomeKey: Bool { true }
  override var canBecomeMain: Bool { true }
}

@MainActor
final class StageFullscreenController {
  private var window: NSWindow?
  func dismiss() {
    window?.close()
    window = nil
  }

  func toggle(_ studio: VideoStudioViewModel) {
    if window != nil {
      dismiss()
      return
    }
    guard let screen = NSApp.keyWindow?.screen ?? NSScreen.main else { return }
    let panel = StageWindow(
      contentRect: screen.frame, styleMask: .borderless, backing: .buffered, defer: false)
    panel.isReleasedWhenClosed = false
    panel.backgroundColor = .black
    panel.level = .mainMenu + 1
    panel.contentView = NSHostingView(rootView: Presentation(studio: studio))
    window = panel
    panel.makeKeyAndOrderFront(nil)
  }

  private struct Presentation: View {
    @Bindable var studio: VideoStudioViewModel
    var body: some View {
      StudioStage(studio: studio, presentation: true)
        .overlay(alignment: .bottom) {
          HStack {
            Button(studio.playing ? "Pause" : "Play") { studio.togglePlay() }.keyboardShortcut(
              .space, modifiers: [])
            Text(studio.clock).monospacedDigit()
            Slider(value: studio.scrubber, in: 0...studio.duration).frame(width: 340)
            Button("Exit") { studio.fullscreen.dismiss() }.keyboardShortcut(.cancelAction)
            Button("F") { studio.fullscreen.dismiss() }.keyboardShortcut("f", modifiers: [])
          }.deskControls(.dark).padding(DeskUI.gap).background(
            .regularMaterial, in: DeskUI.surface
          ).padding(DeskUI.page)
        }.preferredColorScheme(.dark)
    }
  }
}
