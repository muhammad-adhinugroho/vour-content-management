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
  static let toolbarHeight: CGFloat = 36
  static let toolbarControl: CGFloat = 26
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
  func makeBody(configuration: Configuration) -> some View {
    DeskButtonBody(configuration: configuration, primary: primary)
  }
}

private struct DeskButtonBody: View {
  let configuration: ButtonStyle.Configuration
  let primary: Bool
  @Environment(\.colorScheme) private var scheme
  @Environment(\.isEnabled) private var enabled
  @Environment(\.controlSize) private var controlSize
  @State private var hovered = false

  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    let compact = controlSize == .small
    configuration.label
      .font(.system(size: compact ? 12 : 13, weight: primary ? .semibold : .medium))
      .lineLimit(1).truncationMode(.middle)
      .padding(.horizontal, compact ? 12 : 14)
      .frame(minHeight: compact ? DeskUI.smallHeight : DeskUI.controlHeight)
      .foregroundStyle(primary ? theme.onAccent : theme.fg)
      .background(
        primary
          ? theme.accent.opacity(hovered ? 0.9 : 1)
          : (hovered ? theme.elevated : theme.card),
        in: Capsule()
      )
      .overlay(Capsule().strokeBorder(primary ? .clear : (hovered ? theme.lineStrong : theme.border)))
      .contentShape(Capsule())
      .opacity(enabled ? 1 : 0.45)
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
      .animation(.easeOut(duration: 0.12), value: hovered)
      .onHover { isHovering in hovered = isHovering }
  }
}

struct DeskFieldStyle: TextFieldStyle {
  @Environment(\.colorScheme) private var scheme
  func _body(configuration: TextField<Self._Label>) -> some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    let shape = RoundedRectangle(cornerRadius: 12, style: .continuous)
    configuration.textFieldStyle(.plain)
      .padding(.horizontal, 12).padding(.vertical, 9)
      .frame(minHeight: DeskUI.controlHeight)
      .background(theme.card, in: shape)
      .overlay(shape.strokeBorder(theme.border).allowsHitTesting(false))
  }
}

extension View {
  func actionButton() -> some View {
    buttonStyle(DeskButtonStyle(primary: true))
  }

  func toolbarButton(active: Bool = false, prominent: Bool = false) -> some View {
    buttonStyle(ToolbarButtonStyle(active: active, prominent: prominent))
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

enum ToastTone: Equatable {
  case info, success, error
}

struct ToastBanner: View {
  let message: String
  var tone: ToastTone = .info
  var actionTitle: String? = nil
  var action: (() -> Void)? = nil
  var onDismiss: (() -> Void)? = nil
  @Environment(\.colorScheme) private var scheme

  private var iconName: String {
    switch tone {
    case .info: "info.circle.fill"
    case .success: "checkmark.circle.fill"
    case .error: "exclamationmark.triangle.fill"
    }
  }

  var body: some View {
    let colors: VCMTheme = scheme == .dark ? .dark : .light
    let iconColor: Color = switch tone {
    case .info: colors.muted
    case .success: colors.ok
    case .error: colors.bad
    }
    let shape = RoundedRectangle(cornerRadius: 12, style: .continuous)
    HStack(spacing: 10) {
      Image(systemName: iconName)
        .font(.system(size: 13.5, weight: .semibold))
        .foregroundStyle(iconColor)
      Text(message)
        .font(.system(size: 12.5, weight: .medium))
        .foregroundStyle(colors.fg)
        .lineLimit(3)
        .textSelection(.enabled)
        .help(message)
      if let actionTitle, let action {
        Button(actionTitle, action: action)
          .controlSize(.small)
      }
      if let onDismiss {
        Button {
          onDismiss()
        } label: {
          Image(systemName: "xmark")
            .font(.system(size: 10, weight: .semibold))
            .foregroundStyle(colors.muted)
            .frame(width: 20, height: 20)
        }
        .buttonStyle(.plain)
        .help("Dismiss")
      }
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 9)
    .background(.regularMaterial, in: shape)
    .overlay(
      shape.strokeBorder(tone == .error ? colors.bad.opacity(0.45) : colors.lineStrong)
        .allowsHitTesting(false)
    )
    .shadow(color: .black.opacity(scheme == .dark ? 0.35 : 0.14), radius: 14, y: 6)
    .frame(maxWidth: 520)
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

struct ToolbarButtonStyle: ButtonStyle {
  var active = false
  var prominent = false

  func makeBody(configuration: Configuration) -> some View {
    ToolbarButtonBody(configuration: configuration, active: active, prominent: prominent)
  }
}

private struct ToolbarButtonBody: View {
  let configuration: ButtonStyle.Configuration
  let active: Bool
  let prominent: Bool
  @Environment(\.colorScheme) private var scheme
  @Environment(\.isEnabled) private var enabled
  @State private var hovered = false

  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    let shape = RoundedRectangle(cornerRadius: 6, style: .continuous)
    configuration.label
      .font(.system(size: 13, weight: prominent ? .medium : .regular))
      .lineLimit(1)
      .padding(.horizontal, 7)
      .frame(minWidth: DeskUI.toolbarControl, minHeight: DeskUI.toolbarControl)
      .foregroundStyle((active || prominent || hovered) ? theme.fg : theme.muted)
      .background(
        configuration.isPressed
          ? theme.fg.opacity(0.12)
          : (hovered ? theme.fg.opacity(0.08) : .clear),
        in: shape
      )
      .contentShape(shape)
      .opacity(enabled ? 1 : 0.35)
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
      .animation(.easeOut(duration: 0.12), value: hovered)
      .onHover { isHovering in hovered = isHovering }
  }
}

struct PopoverActionRow: View {
  let title: String
  let systemImage: String
  var destructive = false
  var trailingSymbol: String? = nil
  let action: () -> Void
  @Environment(\.colorScheme) private var scheme
  @Environment(\.isEnabled) private var enabled
  @State private var hovered = false

  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    let shape = RoundedRectangle(cornerRadius: 6, style: .continuous)
    Button(action: action) {
      HStack(spacing: 8) {
        Image(systemName: systemImage)
          .font(.system(size: 12, weight: .regular))
          .frame(width: 16)
        Text(title)
          .font(.system(size: 13, weight: .regular))
        Spacer(minLength: 8)
        if let trailingSymbol {
          Image(systemName: trailingSymbol)
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(theme.muted)
        }
      }
      .padding(.horizontal, 8)
      .frame(maxWidth: .infinity, minHeight: 28, alignment: .leading)
      .foregroundStyle(destructive ? theme.bad : theme.fg)
      .background(
        hovered ? (destructive ? theme.bad.opacity(0.12) : theme.fg.opacity(0.08)) : .clear,
        in: shape
      )
      .contentShape(shape)
      .opacity(enabled ? 1 : 0.4)
    }
    .buttonStyle(VCMPressableButtonStyle())
    .onHover { isHovering in hovered = isHovering }
  }
}

struct EyebrowLabel: View {
  let text: String
  @Environment(\.colorScheme) private var scheme
  init(_ text: String) { self.text = text }
  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    Text(text)
      .font(.system(size: 10.5, weight: .medium))
      .tracking(0.8)
      .textCase(.uppercase)
      .foregroundStyle(theme.muted)
  }
}

struct SpinnerRing: View {
  var size: CGFloat = 13
  var lineWidth: CGFloat = 1.6
  @Environment(\.colorScheme) private var scheme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var spinning = false

  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    ZStack {
      Circle()
        .stroke(theme.fg.opacity(0.18), lineWidth: lineWidth)
      Circle()
        .trim(from: 0, to: 0.32)
        .stroke(theme.fg.opacity(0.85), style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
        .rotationEffect(.degrees(spinning ? 360 : 0))
    }
    .frame(width: size, height: size)
    .onAppear {
      guard !reduceMotion else { return }
      withAnimation(.linear(duration: 0.85).repeatForever(autoreverses: false)) {
        spinning = true
      }
    }
  }
}

struct SegmentedPill: View {
  let options: [(value: String, label: String)]
  @Binding var selection: String
  @Environment(\.colorScheme) private var scheme

  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    HStack(spacing: 3) {
      ForEach(options, id: \.value) { option in
        let active = option.value == selection
        Button {
          selection = option.value
        } label: {
          Text(option.label)
            .font(.system(size: 13, weight: active ? .semibold : .medium))
            .lineLimit(1)
            .frame(maxWidth: .infinity, minHeight: 32)
            .foregroundStyle(active ? theme.onAccent : theme.muted)
            .background(active ? theme.accent : .clear, in: Capsule())
            .contentShape(Capsule())
        }
        .buttonStyle(VCMPressableButtonStyle())
        .accessibilityAddTraits(active ? .isSelected : [])
      }
    }
    .padding(3)
    .background(theme.card, in: Capsule())
    .overlay(Capsule().strokeBorder(theme.border))
  }
}
