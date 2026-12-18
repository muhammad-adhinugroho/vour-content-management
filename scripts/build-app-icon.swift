import AppKit

// Draw the supplied artwork at each native icon scale, with the macOS icon grid inset.
let source = URL(fileURLWithPath: CommandLine.arguments[1])
let folder = URL(fileURLWithPath: CommandLine.arguments[2])
guard let logo = NSImage(contentsOf: source) else { fatalError("Missing app artwork") }
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = size * scale
        let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
            bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
            bytesPerRow: 0, bitsPerPixel: 0)!
        let context = NSGraphicsContext(bitmapImageRep: bitmap)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = context
        context.imageInterpolation = .high
        let units = CGFloat(pixels) / 1024
        context.cgContext.scaleBy(x: units, y: units)
        let tile = NSRect(x: 100, y: 100, width: 824, height: 824)
        NSBezierPath(roundedRect: tile, xRadius: 184, yRadius: 184).addClip()
        NSColor.black.setFill()
        tile.fill()
        logo.draw(in: VourArtwork.frame(in: tile))
        NSGraphicsContext.restoreGraphicsState()
        let suffix = scale == 2 ? "@2x" : ""
        let name = "icon_\(size)x\(size)\(suffix).png"
        try bitmap.representation(using: .png, properties: [:])!.write(to: folder.appending(path: name))
    }
}
