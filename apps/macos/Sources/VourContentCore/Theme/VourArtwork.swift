import CoreGraphics

/// Shared by the SwiftUI brand tile and the macOS icon renderer.
/// The 1600 px artwork has a 768 px mark centered at (851, 800).
public enum VourArtwork {
    public static func frame(in tile: CGRect) -> CGRect {
        let side = min(tile.width, tile.height)
        return CGRect(x: tile.midX - side * (851.0 / 1600.0),
                      y: tile.midY - side / 2, width: side, height: side)
    }
}
