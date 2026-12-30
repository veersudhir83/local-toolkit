import AppKit
import SwiftUI

final class AppDelegate: NSObject, NSApplicationDelegate {
    let server: LocalFileServer?
    let baseURL: URL?
    let startupError: String?

    override init() {
        if let rootURL = Self.resolveBudgetTrackerRoot() {
            let srv = LocalFileServer(rootURL: rootURL)
            do {
                let indexURL = try srv.start()
                self.baseURL = indexURL.deletingLastPathComponent()
                self.server = srv
                self.startupError = nil
            } catch {
                self.baseURL = nil
                self.server = nil
                self.startupError = error.localizedDescription
            }
        } else {
            self.baseURL = nil
            self.server = nil
            self.startupError = "Could not locate Budget Tracker assets (index.html and dashboard.html)."
        }
        super.init()
    }

    func applicationWillTerminate(_ notification: Notification) {
        server?.stop()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    /// Resolves `tools/budget-tracker` either from the bundled `.app` Resources
    /// or directly from the repository when running via `swift run`.
    private static func resolveBudgetTrackerRoot() -> URL? {
        let fm = FileManager.default

        if let bundled = Bundle.main.resourceURL?.appendingPathComponent("WebContent"),
           fm.fileExists(atPath: bundled.appendingPathComponent("index.html").path) {
            return bundled
        }

        let roots: [URL] = [
            URL(fileURLWithPath: fm.currentDirectoryPath),
            URL(fileURLWithPath: fm.currentDirectoryPath).deletingLastPathComponent(),
            Bundle.main.bundleURL.deletingLastPathComponent(),
            Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent(),
            Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent(),
            Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        ]

        for root in roots {
            let direct = root.appendingPathComponent("tools/budget-tracker")
            if fm.fileExists(atPath: direct.appendingPathComponent("index.html").path) &&
               fm.fileExists(atPath: direct.appendingPathComponent("dashboard.html").path) {
                return direct
            }
        }

        return nil
    }
}

struct ContentView: View {
    let baseURL: URL?
    let startupError: String?
    @ObservedObject var webState: WebViewState

    var body: some View {
        Group {
            if let baseURL {
                WebViewContainer(baseURL: baseURL, state: webState)
            } else {
                VStack(spacing: 12) {
                    Text("💰")
                        .font(.system(size: 48))
                    Text("Unable to start BudgetFlow")
                        .font(.title2.bold())
                    Text(startupError ?? "Unknown error")
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .padding(32)
            }
        }
        .frame(minWidth: 960, minHeight: 640)
        .navigationTitle(webState.pageTitle)
        .toolbar {
            ToolbarItemGroup(placement: .navigation) {
                Button(action: webState.goBack) {
                    Image(systemName: "chevron.left")
                }
                .help("Back (⌘[)")
                .disabled(!webState.canGoBack)

                Button(action: webState.goForward) {
                    Image(systemName: "chevron.right")
                }
                .help("Forward (⌘])")
                .disabled(!webState.canGoForward)
            }

            ToolbarItem(placement: .principal) {
                Picker("View", selection: Binding(
                    get: { webState.activeTab },
                    set: { webState.navigate(to: $0) }
                )) {
                    ForEach(BudgetTab.allCases) { tab in
                        Label(tab.label, systemImage: tab.systemImage).tag(tab)
                    }
                }
                .pickerStyle(.segmented)
                .frame(width: 240)
            }

            ToolbarItemGroup(placement: .primaryAction) {
                Button(action: webState.reload) {
                    Image(systemName: "arrow.clockwise")
                }
                .help("Reload (⌘R)")

                Button(action: webState.openInDefaultBrowser) {
                    Image(systemName: "safari")
                }
                .help("Open Current Page in Default Browser")
            }
        }
    }
}

@main
struct BudgetFlowApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var webState = WebViewState()

    var body: some Scene {
        WindowGroup("BudgetFlow") {
            ContentView(
                baseURL: appDelegate.baseURL,
                startupError: appDelegate.startupError,
                webState: webState
            )
        }
        .defaultSize(width: 1280, height: 840)
        .commands {
            CommandMenu("Navigate") {
                Button("Transactions") { webState.navigate(to: .transactions) }
                    .keyboardShortcut("1", modifiers: .command)

                Button("Dashboard") { webState.navigate(to: .dashboard) }
                    .keyboardShortcut("2", modifiers: .command)

                Divider()

                Button("Back") { webState.goBack() }
                    .keyboardShortcut("[", modifiers: .command)
                    .disabled(!webState.canGoBack)

                Button("Forward") { webState.goForward() }
                    .keyboardShortcut("]", modifiers: .command)
                    .disabled(!webState.canGoForward)

                Button("Reload Page") { webState.reload() }
                    .keyboardShortcut("r", modifiers: .command)

                Divider()

                Button("Open in Default Browser") { webState.openInDefaultBrowser() }
                    .keyboardShortcut("o", modifiers: [.command, .shift])
            }
        }
    }
}
