import SwiftUI

struct FrameMarks: View {
  let strokes: [[[Double]]]
  var body: some View {
    Canvas { context, size in
      for stroke in strokes {
        var path = Path()
        for point in stroke where point.count == 2 {
          let p = CGPoint(x: point[0] * size.width, y: point[1] * size.height)
          if path.isEmpty { path.move(to: p) } else { path.addLine(to: p) }
        }
        context.stroke(
          path, with: .color(Color(red: 1, green: 90 / 255, blue: 54 / 255)),
          style: .init(lineWidth: max(2, size.width / 200), lineCap: .round, lineJoin: .round))
      }
    }
  }
}

struct CircleOverlayView: View {
  @Binding var strokes: [[[Double]]]
  @State private var current: [[Double]] = []
  var body: some View {
    GeometryReader { proxy in
      let size = proxy.size
      FrameMarks(strokes: strokes + [current])
        .contentShape(Rectangle())
        .gesture(
          DragGesture(minimumDistance: 0).onChanged { value in
            current.append([
              min(1, max(0, value.location.x / size.width)),
              min(1, max(0, value.location.y / size.height)),
            ])
          }.onEnded { value in
            if hypot(value.translation.width, value.translation.height) < 4 {
              let r = min(size.width, size.height) * 0.1
              current = (0...64).map { i -> [Double] in
                let theta = Double(i) * Double.pi / 32
                let x = (value.location.x + r * cos(theta)) / size.width
                let y = (value.location.y + r * sin(theta)) / size.height
                return [min(1, max(0, x)), min(1, max(0, y))]
              }
            }
            strokes.append(current)
            current = []
          })
    }
  }
}
