import Foundation
import Network

/// Lightweight loopback-only static HTTP server backed by Network.framework.
/// Serves LocalKit's HTML/CSS/JS/JSON assets over 127.0.0.1 so that relative
/// `fetch()` calls (e.g. sample JSON files) and `localStorage` behave identically
/// to a standard browser without any CORS or `file://` restrictions.
final class LocalFileServer: @unchecked Sendable {
    private let rootURL: URL
    private let queue = DispatchQueue(label: "com.localkit.fileserver")
    private var listener: NWListener?

    /// Stable port so WKWebView localStorage persists across app launches.
    let preferredPort: UInt16
    private(set) var activePort: UInt16 = 0

    init(rootURL: URL, preferredPort: UInt16 = 48271) {
        self.rootURL = rootURL.standardizedFileURL
        self.preferredPort = preferredPort
    }

    func start() throws -> URL {
        do {
            let url = try startListener(on: preferredPort)
            return url
        } catch {
            // Fall back to an ephemeral port if the preferred port is busy.
            return try startListener(on: 0)
        }
    }

    func stop() {
        listener?.cancel()
        listener = nil
    }

    private func startListener(on portValue: UInt16) throws -> URL {
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = NWEndpoint.hostPort(
            host: "127.0.0.1",
            port: NWEndpoint.Port(rawValue: portValue)!
        )
        let listener = try NWListener(using: params)
        let ready = DispatchSemaphore(value: 0)
        var startError: Error?

        listener.stateUpdateHandler = { state in
            switch state {
            case .ready:
                ready.signal()
            case .failed(let error):
                startError = error
                ready.signal()
            default:
                break
            }
        }

        listener.newConnectionHandler = { [weak self] connection in
            self?.handleConnection(connection)
        }

        listener.start(queue: queue)
        let waitResult = ready.wait(timeout: .now() + 5)

        if waitResult == .timedOut {
            listener.cancel()
            throw NSError(domain: "LocalFileServer", code: 1, userInfo: [
                NSLocalizedDescriptionKey: "Timed out starting local server."
            ])
        }
        if let startError {
            listener.cancel()
            throw startError
        }
        guard let boundPort = listener.port?.rawValue else {
            listener.cancel()
            throw NSError(domain: "LocalFileServer", code: 2, userInfo: [
                NSLocalizedDescriptionKey: "Could not determine bound port."
            ])
        }

        self.listener = listener
        self.activePort = boundPort
        return URL(string: "http://127.0.0.1:\(boundPort)/index.html")!
    }

    private func handleConnection(_ connection: NWConnection) {
        connection.start(queue: queue)
        receiveRequest(on: connection, buffer: Data())
    }

    private func receiveRequest(on connection: NWConnection, buffer: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self else {
                connection.cancel()
                return
            }
            if let error {
                _ = error
                connection.cancel()
                return
            }
            var accumulated = buffer
            if let data { accumulated.append(data) }

            if let headerEnd = accumulated.range(of: Data("\r\n\r\n".utf8)) {
                let headerData = accumulated[..<headerEnd.lowerBound]
                let response = self.buildResponse(for: headerData)
                connection.send(content: response, completion: .contentProcessed { _ in
                    connection.cancel()
                })
            } else if isComplete || accumulated.count > 65536 {
                connection.cancel()
            } else {
                self.receiveRequest(on: connection, buffer: accumulated)
            }
        }
    }

    private func buildResponse(for headerData: Data.SubSequence) -> Data {
        guard let requestText = String(data: headerData, encoding: .utf8),
              let firstLine = requestText.components(separatedBy: "\r\n").first else {
            return httpResponse(status: "400 Bad Request", contentType: "text/plain; charset=utf-8", body: Data("Bad Request".utf8))
        }

        let parts = firstLine.split(separator: " ")
        guard parts.count >= 2 else {
            return httpResponse(status: "400 Bad Request", contentType: "text/plain; charset=utf-8", body: Data("Bad Request".utf8))
        }

        let method = String(parts[0])
        guard method == "GET" || method == "HEAD" else {
            return httpResponse(status: "405 Method Not Allowed", contentType: "text/plain; charset=utf-8", body: Data("Method Not Allowed".utf8))
        }

        let rawTarget = String(parts[1])
        let pathOnly = rawTarget.components(separatedBy: "?").first ?? rawTarget
        let decodedPath = pathOnly.removingPercentEncoding ?? pathOnly
        let relative = decodedPath == "/" ? "index.html" : decodedPath.trimmingCharacters(in: CharacterSet(charactersIn: "/"))

        let candidateURL = rootURL.appendingPathComponent(relative).standardizedFileURL
        // Guard against directory traversal outside rootURL.
        guard candidateURL.path.hasPrefix(rootURL.path + "/") || candidateURL.path == rootURL.path else {
            return httpResponse(status: "403 Forbidden", contentType: "text/plain; charset=utf-8", body: Data("Forbidden".utf8))
        }

        var finalURL = candidateURL
        var isDir: ObjCBool = false
        if FileManager.default.fileExists(atPath: finalURL.path, isDirectory: &isDir), isDir.boolValue {
            finalURL = finalURL.appendingPathComponent("index.html")
        }

        guard let body = try? Data(contentsOf: finalURL) else {
            return httpResponse(status: "404 Not Found", contentType: "text/plain; charset=utf-8", body: Data("Not Found".utf8))
        }

        let mime = mimeType(for: finalURL.pathExtension.lowercased())
        return httpResponse(
            status: "200 OK",
            contentType: mime,
            body: method == "HEAD" ? Data() : body,
            contentLength: body.count
        )
    }

    private func httpResponse(status: String, contentType: String, body: Data, contentLength: Int? = nil) -> Data {
        let length = contentLength ?? body.count
        let header = [
            "HTTP/1.1 \(status)",
            "Content-Type: \(contentType)",
            "Content-Length: \(length)",
            "Cache-Control: no-cache",
            "Connection: close",
            "",
            ""
        ].joined(separator: "\r\n")
        var data = Data(header.utf8)
        data.append(body)
        return data
    }

    private func mimeType(for ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "css":         return "text/css; charset=utf-8"
        case "js", "mjs":   return "application/javascript; charset=utf-8"
        case "json":        return "application/json; charset=utf-8"
        case "svg":         return "image/svg+xml"
        case "png":         return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif":         return "image/gif"
        case "webp":        return "image/webp"
        case "ico":         return "image/x-icon"
        case "woff2":       return "font/woff2"
        case "woff":        return "font/woff"
        case "txt":         return "text/plain; charset=utf-8"
        default:            return "application/octet-stream"
        }
    }
}
