import AppKit
import SwiftUI
import UniformTypeIdentifiers
import WebKit

enum BudgetTab: String, CaseIterable, Identifiable {
    case transactions = "index.html"
    case dashboard = "dashboard.html"

    var id: String { rawValue }

    var label: String {
        switch self {
        case .transactions: return "Transactions"
        case .dashboard:    return "Dashboard"
        }
    }

    var systemImage: String {
        switch self {
        case .transactions: return "list.bullet.rectangle"
        case .dashboard:    return "chart.pie"
        }
    }
}

final class WebViewState: ObservableObject {
    @Published var activeTab: BudgetTab = .transactions
    @Published var canGoBack = false
    @Published var canGoForward = false
    @Published var pageTitle = "BudgetFlow"
    @Published var currentURL: URL?

    weak var webView: WKWebView?
    var baseURL: URL?

    func navigate(to tab: BudgetTab) {
        guard let baseURL, let webView else { return }
        let target = baseURL.appendingPathComponent(tab.rawValue)
        activeTab = tab
        if webView.url?.path != target.path {
            webView.load(URLRequest(url: target))
        }
    }

    func goBack() {
        webView?.goBack()
    }

    func goForward() {
        webView?.goForward()
    }

    func reload() {
        webView?.reload()
    }

    func openInDefaultBrowser() {
        guard let url = webView?.url ?? baseURL?.appendingPathComponent("index.html") else { return }
        NSWorkspace.shared.open(url)
    }
}

struct WebViewContainer: NSViewRepresentable {
    let baseURL: URL
    @ObservedObject var state: WebViewState

    func makeCoordinator() -> Coordinator {
        Coordinator(state: state)
    }

    func makeNSView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.preferences.setValue(true, forKey: "developerExtrasEnabled")

        // Hide the "LocalKit /" breadcrumb inside the standalone BudgetFlow app.
        let hideBreadcrumbCSS = ".navbar__back, .navbar__divider { display: none !important; }"
        let scriptSource = """
        (function() {
          var style = document.createElement('style');
          style.textContent = \(String(reflecting: hideBreadcrumbCSS));
          document.head.appendChild(style);
        })();
        """
        config.userContentController.addUserScript(
            WKUserScript(source: scriptSource, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        )

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true

        context.coordinator.observe(webView: webView)
        state.webView = webView
        state.baseURL = baseURL

        let initialURL = baseURL.appendingPathComponent(BudgetTab.transactions.rawValue)
        state.currentURL = initialURL
        webView.load(URLRequest(url: initialURL))
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
        private let state: WebViewState
        private var observations: [NSKeyValueObservation] = []

        init(state: WebViewState) {
            self.state = state
        }

        func observe(webView: WKWebView) {
            observations = [
                webView.observe(\.canGoBack, options: [.initial, .new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.state.canGoBack = wv.canGoBack }
                },
                webView.observe(\.canGoForward, options: [.initial, .new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.state.canGoForward = wv.canGoForward }
                },
                webView.observe(\.title, options: [.initial, .new]) { [weak self] wv, _ in
                    let title = wv.title?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                    DispatchQueue.main.async {
                        self?.state.pageTitle = title.isEmpty ? "BudgetFlow" : title
                    }
                },
                webView.observe(\.url, options: [.initial, .new]) { [weak self] wv, _ in
                    DispatchQueue.main.async {
                        guard let self else { return }
                        self.state.currentURL = wv.url
                        if let path = wv.url?.lastPathComponent {
                            if path == BudgetTab.dashboard.rawValue {
                                self.state.activeTab = .dashboard
                            } else if path == BudgetTab.transactions.rawValue || path.isEmpty {
                                self.state.activeTab = .transactions
                            }
                        }
                    }
                }
            ]
        }

        // MARK: - Navigation & Downloads

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if navigationAction.shouldPerformDownload {
                decisionHandler(.download)
                return
            }

            guard let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }

            // Open external http(s) links in the user's default browser.
            if let host = url.host,
               (url.scheme == "http" || url.scheme == "https"),
               host != "127.0.0.1" && host != "localhost",
               navigationAction.navigationType == .linkActivated {
                NSWorkspace.shared.open(url)
                decisionHandler(.cancel)
                return
            }

            // Handle blob: / data: downloads triggered by Export button.
            if url.scheme == "blob" || url.scheme == "data" {
                decisionHandler(.download)
                return
            }

            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
            download.delegate = self
        }

        func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
            download.delegate = self
        }

        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
            DispatchQueue.main.async {
                let panel = NSSavePanel()
                panel.nameFieldStringValue = suggestedFilename.isEmpty ? "budget-tracker-data.json" : suggestedFilename
                panel.canCreateDirectories = true
                if panel.runModal() == .OK {
                    completionHandler(panel.url)
                } else {
                    completionHandler(nil)
                }
            }
        }

        func downloadDidFinish(_ download: WKDownload) {}

        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            DispatchQueue.main.async {
                let alert = NSAlert()
                alert.alertStyle = .warning
                alert.messageText = "Export Failed"
                alert.informativeText = error.localizedDescription
                alert.runModal()
            }
        }

        // MARK: - File Picker (Import JSON)

        func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
            let panel = NSOpenPanel()
            panel.allowsMultipleSelection = parameters.allowsMultipleSelection
            panel.canChooseDirectories = false
            panel.canChooseFiles = true
            panel.allowedContentTypes = [.json, .item]

            if panel.runModal() == .OK {
                completionHandler(panel.urls)
            } else {
                completionHandler(nil)
            }
        }

        // MARK: - JavaScript Dialogs

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let alert = NSAlert()
            alert.messageText = "BudgetFlow"
            alert.informativeText = message
            alert.addButton(withTitle: "OK")
            alert.runModal()
            completionHandler()
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let alert = NSAlert()
            alert.messageText = "BudgetFlow"
            alert.informativeText = message
            alert.addButton(withTitle: "OK")
            alert.addButton(withTitle: "Cancel")
            completionHandler(alert.runModal() == .alertFirstButtonReturn)
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            let alert = NSAlert()
            alert.messageText = prompt
            let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24))
            field.stringValue = defaultText ?? ""
            alert.accessoryView = field
            alert.addButton(withTitle: "OK")
            alert.addButton(withTitle: "Cancel")
            if alert.runModal() == .alertFirstButtonReturn {
                completionHandler(field.stringValue)
            } else {
                completionHandler(nil)
            }
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url {
                if let host = url.host, host != "127.0.0.1" && host != "localhost",
                   (url.scheme == "http" || url.scheme == "https") {
                    NSWorkspace.shared.open(url)
                } else {
                    webView.load(URLRequest(url: url))
                }
            }
            return nil
        }
    }
}
