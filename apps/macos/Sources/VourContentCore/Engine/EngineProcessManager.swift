import Foundation
import Observation

@Observable @MainActor public final class EngineProcessManager {
    public private(set) var baseURL = URL(string: "http://127.0.0.1:4801")!
    public private(set) var isHealthy = false
    public private(set) var recentLogs: [String] = []
    public var onSSEEvent: ((String, Data) -> Void)?
    @ObservationIgnored private var child: Process?
    @ObservationIgnored private var events: Task<Void, Never>?
    @ObservationIgnored private var startup: Task<Void, Error>?
    public init() {}

    public nonisolated static let root: URL = {
        let env = ProcessInfo.processInfo.environment
        if let path = env["VCM_ROOT"] ?? Bundle.main.object(forInfoDictionaryKey: "VCMRoot") as? String {
            return URL(fileURLWithPath: path, isDirectory: true)
        }
        let cwd = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        for start in [cwd, Bundle.main.bundleURL] {
            var dir = start
            while dir.path != "/" {
                if FileManager.default.fileExists(atPath: dir.appendingPathComponent("apps/engine").path) { return dir }
                dir.deleteLastPathComponent()
            }
        }
        return cwd
    }()

    public nonisolated static func buildDaemonEnvironment(vcmRoot: URL, port: Int,
                           baseEnv: [String:String] = ProcessInfo.processInfo.environment) -> [String:String] {
        var env = baseEnv
        let home = env["HOME"] ?? NSHomeDirectory()
        let nodeBin = Bundle.main.object(forInfoDictionaryKey: "VCMNodeBin") as? String
        let paths = [nodeBin, "/opt/homebrew/bin", "\(home)/.local/bin", "\(home)/.opencode/bin",
                     "\(home)/.cache/vour-editor/venv/bin", "\(home)/.gym-edits/venv/bin", "/usr/local/bin",
                     env["PATH"] ?? "/usr/bin:/bin:/usr/sbin:/sbin"]
        env["PATH"] = paths.compactMap { path in path }.joined(separator: ":")
        env["VCM_ROOT"] = vcmRoot.path
        env["VCM_ENGINE_PORT"] = String(port)
        return env
    }

    private enum Status { case engine, occupied, offline }
    private func probe(_ url: URL) async -> Status {
        let req = URLRequest(url: url.appending(path: "health"), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 1)
        do {
            let (data, _) = try await URLSession.shared.data(for: req)
            let response = try? JSONDecoder().decode(JSON.self, from: data)
            return response?["service"].string == "vcm-engine" && response?["ok"].bool == true ? .engine : .occupied
        } catch let error as URLError where error.code == .cannotConnectToHost {
            return .offline
        } catch { return .occupied }
    }

    private func log(_ text: String) {
        recentLogs.append(contentsOf: text.split(whereSeparator: \.isNewline).map(String.init))
        if recentLogs.count > 100 { recentLogs.removeFirst(recentLogs.count - 100) }
    }

    private func spawn(port: Int) throws {
        let proc = Process()
        let bundled = Bundle.main.executableURL?.deletingLastPathComponent().appending(path: "node")
        let node = bundled.flatMap { file in FileManager.default.isExecutableFile(atPath: file.path) ? file : nil }
        var env = Self.buildDaemonEnvironment(vcmRoot: Self.root, port: port)
        let candidates = (env["PATH"] ?? "").split(separator: ":").map { path in
            URL(fileURLWithPath: String(path)).appending(path: "node")
        }
        guard let executable = node ?? candidates.first(where: { file in FileManager.default.isExecutableFile(atPath: file.path) })
        else { throw EngineError("Node.js is missing from the app and PATH") }
        proc.executableURL = executable
        proc.arguments = [Self.root.appending(path: "apps/engine/dist/server.js").path]
        proc.currentDirectoryURL = Self.root
        if let node { env["PATH"] = node.deletingLastPathComponent().path + ":" + (env["PATH"] ?? "") }
        proc.environment = env
        let pipe = Pipe()
        proc.standardOutput = pipe
        proc.standardError = pipe
        pipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            if data.isEmpty { handle.readabilityHandler = nil; return }
            Task { @MainActor in self?.log(String(decoding: data, as: UTF8.self)) }
        }
        try proc.run()
        child = proc
    }

    public func ensureRunning() async throws {
        if let startup { return try await startup.value }
        let task = Task { try await connect() }
        startup = task
        defer { startup = nil }
        try await task.value
    }

    private func connect() async throws {
        for port in 4801...4810 {
            let url = URL(string: "http://127.0.0.1:\(port)")!
            let status = await probe(url)
            try Task.checkCancellation()
            if status == .occupied { continue }
            if status == .offline {
                stopChild()
                try spawn(port: port)
                var ready = false
                for _ in 0..<100 {
                    try await Task.sleep(for: .milliseconds(150))
                    if await probe(url) == .engine { ready = true; break }
                    if child?.isRunning != true { break }
                }
                if !ready {
                    stopChild()
                    let detail = recentLogs.suffix(5).joined(separator: "\n")
                    throw EngineError("Engine failed to start at \(url)\n\(detail)")
                }
            }
            try Task.checkCancellation()
            baseURL = url
            isHealthy = true
            events?.cancel()
            events = Task { [weak self] in
                while !Task.isCancelled {
                    do {
                        let (bytes, _) = try await URLSession.shared.bytes(from: url.appending(path: "api/events"))
                        var event = "message"
                        for try await line in bytes.lines {
                            try Task.checkCancellation()
                            if line.hasPrefix("event:") { event = line.dropFirst(6).trimmingCharacters(in: .whitespaces) }
                            if line.hasPrefix("data:") {
                                self?.isHealthy = true
                                self?.onSSEEvent?(event, Data(line.dropFirst(5).trimmingCharacters(in: .whitespaces).utf8))
                                event = "message"
                            }
                        }
                    } catch { if Task.isCancelled { return } }
                    if Task.isCancelled { return }
                    self?.isHealthy = false
                    try? await Task.sleep(for: .seconds(2))
                    guard !Task.isCancelled, let self else { return }
                    if await self.probe(url) == .offline && !Task.isCancelled {
                        do { try await self.ensureRunning(); return }
                        catch { self.log(error.localizedDescription) }
                    }
                }
            }
            return
        }
        throw EngineError("No available engine port in 4801–4810")
    }

    private func stopChild() {
        if let child, child.isRunning { child.terminate() }
        child = nil
    }
    public func stop() {
        startup?.cancel()
        events?.cancel()
        stopChild()
        isHealthy = false
    }
}
