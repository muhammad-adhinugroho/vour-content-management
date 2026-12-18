import AVKit
import SwiftUI
import VourContentCore

struct NativeVideoStage: NSViewRepresentable {
  let player: AVPlayer
  let fit: FitMode
  func makeNSView(context: Context) -> AVPlayerView {
    let view = AVPlayerView()
    view.controlsStyle = .none
    view.player = player
    return view
  }
  func updateNSView(_ view: AVPlayerView, context: Context) {
    view.videoGravity = fit == .fit ? .resizeAspect : .resizeAspectFill
  }

  static func picture(_ item: AVPlayerItem, size: CGSize, fit: FitMode, marks: [[[Double]]])
    async throws -> String?
  {
    let generator = AVAssetImageGenerator(asset: item.asset)
    generator.appliesPreferredTrackTransform = true
    generator.videoComposition = item.videoComposition
    generator.requestedTimeToleranceAfter = .zero
    generator.requestedTimeToleranceBefore = .zero
    let (image, _) = try await generator.image(at: item.currentTime())
    let output = ImageRenderer(
      content: ZStack {
        Color.black
        Image(decorative: image, scale: 1).resizable().aspectRatio(
          contentMode: fit == .fit ? .fit : .fill
        )
        .frame(width: size.width, height: size.height).clipped()
        FrameMarks(strokes: marks)
      }.frame(width: size.width, height: size.height))
    guard let cg = output.cgImage,
      let data = NSBitmapImageRep(cgImage: cg)
        .representation(using: .jpeg, properties: [.compressionFactor: 0.86])
    else { return nil }
    return "data:image/jpeg;base64," + data.base64EncodedString()
  }
}
