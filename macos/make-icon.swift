import AppKit
import Foundation

// Renders a clean 1024x1024 macOS app icon matching BudgetFlow's indigo/dark palette.
let size = 1024
let outputDir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "AppIcon.iconset")

let fm = FileManager.default
try? fm.removeItem(at: outputDir)
try fm.createDirectory(at: outputDir, withIntermediateDirectories: true)

func renderIcon(px: Int) -> Data? {
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: px,
        pixelsHigh: px,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    rep.size = NSSize(width: px, height: px)

    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

    let s = CGFloat(px)
    // Standard macOS rounded-square inset (~82% of canvas)
    let inset = s * 0.088
    let rect = NSRect(x: inset, y: inset, width: s - inset * 2, height: s - inset * 2)
    let radius = rect.width * 0.223
    let path = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)

    // Background gradient (deep slate -> indigo glow)
    let gradient = NSGradient(colors: [
        NSColor(calibratedRed: 0.11, green: 0.13, blue: 0.22, alpha: 1.0),
        NSColor(calibratedRed: 0.22, green: 0.20, blue: 0.45, alpha: 1.0),
        NSColor(calibratedRed: 0.39, green: 0.40, blue: 0.95, alpha: 1.0)
    ])!
    path.addClip()
    gradient.draw(in: rect, angle: -45)

    // Subtle inner highlight border
    let strokePath = NSBezierPath(roundedRect: rect.insetBy(dx: s * 0.01, dy: s * 0.01), xRadius: radius, yRadius: radius)
    NSColor(calibratedWhite: 1.0, alpha: 0.18).setStroke()
    strokePath.lineWidth = max(1, s * 0.012)
    strokePath.stroke()

    // Centered emoji glyph
    let emoji = "💰" as NSString
    let fontSize = rect.width * 0.54
    let font = NSFont.systemFont(ofSize: fontSize)
    let attrs: [NSAttributedString.Key: Any] = [.font: font]
    let textSize = emoji.size(withAttributes: attrs)
    let drawRect = NSRect(
        x: rect.midX - textSize.width / 2,
        y: rect.midY - textSize.height / 2 + s * 0.01,
        width: textSize.width,
        height: textSize.height
    )
    emoji.draw(in: drawRect, withAttributes: attrs)

    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])
}

let specs: [(String, Int)] = [
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024),
]

for (name, px) in specs {
    if let data = renderIcon(px: px) {
        try data.write(to: outputDir.appendingPathComponent(name))
    }
}
