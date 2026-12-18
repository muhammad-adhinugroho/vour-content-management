import SwiftUI

public enum VCMTheme: String, CaseIterable, Sendable {
    case dark, light
    private func color(_ dark: Int, _ light: Int) -> Color {
        let hex = self == .dark ? dark : light
        return Color(.sRGB, red: Double(hex >> 16)/255, green: Double((hex >> 8) & 255)/255, blue: Double(hex & 255)/255)
    }
    public var bg: Color { color(0x050505,0xf5f5f4) }
    public var panel: Color { color(0x0c0c0c,0xffffff) }
    public var card: Color { color(0x131313,0xefefed) }
    public var elevated: Color { color(0x1b1b1b,0xe5e5e2) }
    public var border: Color { self == .dark ? .white.opacity(0.08) : .black.opacity(0.09) }
    public var line: Color { border }
    public var lineStrong: Color { self == .dark ? .white.opacity(0.18) : .black.opacity(0.24) }
    public var fg: Color { color(0xf2f2f2,0x111111) }
    public var muted: Color { color(0x9e9e9e,0x575757) }
    public var accent: Color { color(0xffffff,0x111111) }
    public var onAccent: Color { color(0x090909,0xffffff) }
    public var mark: Color { color(0xff5a36,0xff5a36) }
    public var ok: Color { color(0x4ade80,0x15803d) }
    public var warn: Color { color(0xfbbf24,0xb45309) }
    public var bad: Color { color(0xf87171,0xb91c1c) }
    public static let panelRadius: CGFloat = 18, cardRadius: CGFloat = 10, chipRadius: CGFloat = 8, primaryRadius: CGFloat = 999
}

public struct BrandMoonMark: Shape {
    public init() {}
    public func path(in rect: CGRect) -> Path {
        var path = Path()
        path.addArc(center: CGPoint(x: rect.midX, y: rect.midY), radius: min(rect.width,rect.height)/2,
                    startAngle: .degrees(90), endAngle: .degrees(270), clockwise: false)
        path.closeSubpath()
        return path
    }
}

public struct VCMPressableButtonStyle: ButtonStyle {
    public init() {}
    public func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.96 : 1)
            .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
    }
}
