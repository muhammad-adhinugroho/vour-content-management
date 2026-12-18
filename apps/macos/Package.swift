// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "VourContent",
    platforms: [.macOS(.v15)],
    products: [
        .library(name: "VourContentCore", targets: ["VourContentCore"]),
        .executable(name: "VourContentApp", targets: ["VourContentApp"])
    ],
    targets: [
        .target(name: "VourContentCore"),
        .executableTarget(name: "VourContentApp", dependencies: ["VourContentCore"], resources: [.copy("Resources/vourdev-logo.jpeg")]),
        .testTarget(name: "VourContentTests", dependencies: ["VourContentCore", "VourContentApp"])
    ]
)
