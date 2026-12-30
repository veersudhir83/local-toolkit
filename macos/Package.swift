// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "BudgetFlowApp",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .executable(name: "BudgetFlowApp", targets: ["BudgetFlowApp"])
    ],
    targets: [
        .executableTarget(
            name: "BudgetFlowApp",
            path: "Sources/BudgetFlowApp"
        )
    ]
)
