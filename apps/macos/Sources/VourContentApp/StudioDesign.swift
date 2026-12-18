import SwiftUI
import VourContentCore

enum DeskUI {
  static let page: CGFloat = 32
  static let section: CGFloat = 20
  static let panel: CGFloat = 16
  static let gap: CGFloat = 12
  static let compact: CGFloat = 8
  static let controlHeight: CGFloat = 34
  static let smallHeight: CGFloat = 30
  static let brandHeight: CGFloat = 36
  static let titleInset: CGFloat = 36
  static let control = RoundedRectangle(cornerRadius: VCMTheme.cardRadius, style: .continuous)
  static let surface = RoundedRectangle(cornerRadius: VCMTheme.panelRadius, style: .continuous)
  static let clip = RoundedRectangle(cornerRadius: 4, style: .continuous)
  // Reserve the left end of editor toolbars for the native window buttons.
  static let windowControls: CGFloat = 80
}

struct VourLogo: View {
  var size: CGFloat = DeskUI.brandHeight
  private static let artwork: NSImage = {
    let url =
      Bundle.main.url(forResource: "vourdev-logo", withExtension: "jpeg")
      ?? Bundle.module.url(forResource: "vourdev-logo", withExtension: "jpeg")
    return url.flatMap { file in NSImage(contentsOf: file) } ?? NSApp.applicationIconImage
  }()
  var body: some View {
    let frame = VourArtwork.frame(in: CGRect(x: 0, y: 0, width: size, height: size))
    Image(nsImage: Self.artwork).resizable().interpolation(.high).scaledToFit()
      .frame(width: frame.width, height: frame.height)
      .offset(x: frame.minX, y: frame.minY)
      .frame(width: size, height: size)
      .background(Color.black)
      .clipShape(RoundedRectangle(cornerRadius: size * 0.25, style: .continuous))
      .accessibilityHidden(true)
  }
}

struct DeskButtonStyle: ButtonStyle {
  var primary = false
  @Environment(\.colorScheme) private var scheme
  @Environment(\.isEnabled) private var enabled
  @Environment(\.controlSize) private var controlSize

  func makeBody(configuration: Configuration) -> some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    let compact = controlSize == .small
    configuration.label
      .font(.system(size: compact ? 12 : 13, weight: primary ? .semibold : .medium))
      .lineLimit(1).truncationMode(.middle)
      .padding(.horizontal, compact ? 10 : DeskUI.gap)
      .frame(minHeight: compact ? DeskUI.smallHeight : DeskUI.controlHeight)
      .foregroundStyle(primary ? theme.onAccent : theme.fg)
      .background(primary ? theme.accent : theme.elevated, in: DeskUI.control)
      .overlay(DeskUI.control.strokeBorder(primary ? .clear : theme.border))
      .contentShape(DeskUI.control)
      .opacity(enabled ? 1 : 0.45)
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
  }
}

struct DeskFieldStyle: TextFieldStyle {
  @Environment(\.colorScheme) private var scheme
  func _body(configuration: TextField<Self._Label>) -> some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    configuration.textFieldStyle(.plain)
      .padding(.horizontal, 10).padding(.vertical, 8)
      .frame(minHeight: DeskUI.controlHeight)
      .background(theme.card, in: DeskUI.control)
      .overlay(DeskUI.control.strokeBorder(theme.lineStrong).allowsHitTesting(false))
  }
}

extension View {
  func actionButton() -> some View {
    buttonStyle(DeskButtonStyle(primary: true))
  }

  func windowDragArea() -> some View {
    contentShape(Rectangle()).gesture(WindowDragGesture())
  }

  func studioPane() -> some View {
    modifier(StudioPane())
  }
}

private struct StudioPane: ViewModifier {
  @Environment(\.colorScheme) private var scheme
  func body(content: Content) -> some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    content.padding(DeskUI.panel).frame(maxHeight: .infinity, alignment: .top)
      .background(theme.panel, in: DeskUI.surface)
      .overlay(DeskUI.surface.strokeBorder(theme.border).allowsHitTesting(false))
  }
}

extension View {
  func deskControls(_ theme: VCMTheme) -> some View {
    buttonStyle(DeskButtonStyle())
      .textFieldStyle(DeskFieldStyle())
      .toggleStyle(DeskToggleStyle())
      .tint(theme.accent)
      .foregroundStyle(theme.fg)
  }

  func deskPopover<Panel: View>(
    isPresented: Binding<Bool>, @ViewBuilder content: @escaping () -> Panel
  ) -> some View {
    modifier(DeskPopover(isPresented: isPresented, panel: content))
  }
}

// Popovers are separate macOS presentations. Carry the host's choice into the new window.
private struct DeskPopover<Panel: View>: ViewModifier {
  @Environment(\.colorScheme) private var scheme
  @Binding var isPresented: Bool
  let panel: () -> Panel
  func body(content: Content) -> some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    content.popover(isPresented: $isPresented) {
      panel().deskControls(theme)
        .background(theme.panel.ignoresSafeArea())
        .environment(\.colorScheme, scheme)
        .preferredColorScheme(scheme)
    }
  }
}

private struct DeskToggleStyle: ToggleStyle {
  @Environment(\.colorScheme) private var scheme
  func makeBody(configuration: Configuration) -> some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    Button {
      configuration.isOn.toggle()
    } label: {
      HStack(spacing: DeskUI.compact) {
        let box = RoundedRectangle(cornerRadius: 5, style: .continuous)
        Image(systemName: "checkmark").font(.system(size: 10, weight: .bold))
          .foregroundStyle(configuration.isOn ? theme.onAccent : .clear)
          .frame(width: 16, height: 16)
          .background(configuration.isOn ? theme.accent : theme.card, in: box)
          .overlay(box.strokeBorder(theme.lineStrong))
        configuration.label
      }.frame(minHeight: 24).contentShape(Rectangle())
    }.buttonStyle(VCMPressableButtonStyle())
      .accessibilityRepresentation {
        Toggle(isOn: configuration.$isOn) { configuration.label }.toggleStyle(.checkbox)
      }
  }
}
