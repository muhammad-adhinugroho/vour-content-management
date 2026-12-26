import Foundation
import UniformTypeIdentifiers

public struct EngineError: LocalizedError, Sendable {
    public let errorDescription: String?
    public init(_ reason: String) { errorDescription = reason }
}

public actor EngineAPIClient {
    public nonisolated let baseURL: URL
    public init(baseURL: URL = URL(string: "http://127.0.0.1:4801")!) { self.baseURL = baseURL }

    private func perform<T: Decodable>(_ method: String, _ path: String, body: Data? = nil,
                                       type: String = "application/json", file: URL? = nil) async throws -> T {
        guard let url = URL(string: path, relativeTo: baseURL)?.absoluteURL,
              url.host == baseURL.host, url.port == baseURL.port, url.scheme == baseURL.scheme else {
            throw URLError(.badURL)
        }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 900)
        req.httpMethod = method
        req.setValue(type, forHTTPHeaderField: "Content-Type")
        req.httpBody = body
        let result: (Data, URLResponse)
        if let file { result = try await URLSession.shared.upload(for: req, fromFile: file) }
        else { result = try await URLSession.shared.data(for: req) }
        let code = (result.1 as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(code) else {
            let error = try? JSONDecoder().decode(JSON.self, from: result.0)["error"].string
            throw EngineError(error?.isEmpty == false ? error! : "Engine HTTP \(code) • " + String(decoding: result.0.prefix(256), as: UTF8.self))
        }
        return try JSONDecoder().decode(T.self, from: result.0.isEmpty ? Data("null".utf8) : result.0)
    }

    public func get(_ path: String) async throws -> JSON { try await perform("GET", path) }
    public func post(_ path: String, _ body: JSON = [:]) async throws -> JSON {
        try await perform("POST", path, body: JSONEncoder().encode(body))
    }
    public func put(_ path: String, _ body: JSON) async throws -> JSON {
        try await perform("PUT", path, body: JSONEncoder().encode(body))
    }
    public func patch(_ path: String, _ body: JSON) async throws -> JSON {
        try await perform("PATCH", path, body: JSONEncoder().encode(body))
    }
    public func delete(_ path: String) async throws -> JSON { try await perform("DELETE", path) }

    // Stage large footage on disk so a multipart request never needs a second in-memory copy.
    public func upload(_ path: String, fields: [String:String], files: [String:URL], attachments: [URL] = []) async throws -> JSON {
        let boundary = UUID().uuidString
        let temp = FileManager.default.temporaryDirectory.appendingPathComponent(boundary)
        guard FileManager.default.createFile(atPath: temp.path, contents: nil) else { throw CocoaError(.fileWriteUnknown) }
        defer { try? FileManager.default.removeItem(at: temp) }
        let output = try FileHandle(forWritingTo: temp)
        func write(_ text: String) throws { try output.write(contentsOf: Data(text.utf8)) }
        func field(_ name: String) throws {
            try write("--\(boundary)\r\nContent-Disposition: form-data; name=\"\(name)\"")
        }
        for (name, value) in fields {
            try field(name)
            try write("\r\n\r\n\(value)\r\n")
        }
        // Attachments share one field name, so the engine reads them as a list in this order.
        for (name,url) in files.map({ ($0.key, $0.value) }) + attachments.map({ ("attachments", $0) }) {
            let filename = url.lastPathComponent.replacingOccurrences(of: "[\"\\r\\n]", with: "_", options: .regularExpression)
            let mime = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
            try field(name)
            try write("; filename=\"\(filename)\"\r\nContent-Type: \(mime)\r\n\r\n")
            let handle = try FileHandle(forReadingFrom: url)
            defer { try? handle.close() }
            while let chunk = try handle.read(upToCount: 1024 * 1024), !chunk.isEmpty {
                try Task.checkCancellation()
                try output.write(contentsOf: chunk)
            }
            try write("\r\n")
        }
        try write("--\(boundary)--\r\n")
        try output.close()
        return try await perform("POST", path, type: "multipart/form-data; boundary=\(boundary)", file: temp)
    }

    private struct Sidecar: Decodable { let nle: NLEState }
    public func fetchNLE(id: String) async throws -> NLEState {
        let response: Sidecar = try await perform("GET", "/api/edits/\(id)/nle")
        return response.nle
    }
    @discardableResult
    public func saveNLE(id: String, state: NLEState) async throws -> NLEState {
        let response: Sidecar = try await perform("PUT", "/api/edits/\(id)/nle", body: JSONEncoder().encode(state))
        return response.nle
    }
    public func fetchHome() async throws -> HomePayload { try await perform("GET", "/api/studio/home") }
    public func fetchEdits() async throws -> [EditSummary] { try await get("/api/edits")["edits"].decode([EditSummary].self) }
    public func fetchEditDetail(id: String) async throws -> EditDetailResponse { try await perform("GET", "/api/edits/\(id)") }
    public func createSampleEdit() async throws -> JSON { try await post("/api/edits", ["sample":true]) }
    public func createEdit(fields: [String:String], files: [String:URL]) async throws -> JSON {
        try await upload("/api/edits", fields: fields, files: files)
    }
    public func sendFrameNote(id: String, body: JSON) async throws -> JSON { try await post("/api/edits/\(id)/note", body) }
    public func stopRun(id: String) async throws -> JSON { try await post("/api/edits/\(id)/stop") }
    public func continueRun(id: String) async throws -> JSON { try await post("/api/edits/\(id)/continue") }
    public func renameEdit(id: String, title: String) async throws -> JSON { try await patch("/api/edits/\(id)", ["title": .string(title)]) }
    public func deleteEdit(id: String) async throws -> JSON { try await delete("/api/edits/\(id)") }
    public func exportEdit(id: String) async throws -> JSON { try await post("/api/edits/\(id)/export") }
    public func uploadEditAudio(id: String, kind: String, fileURL: URL) async throws -> AudioUpload {
        try await upload("/api/edits/\(id)/audio", fields: ["kind":kind], files: ["file":fileURL]).decode(AudioUpload.self)
    }
    public func transcribeEdit(id: String) async throws -> JSON { try await post("/api/edits/\(id)/transcribe") }
    public func createCaption(id: String, label: String, start: Double, duration: Double, templateId: String? = nil) async throws -> JSON {
        var body: [String: JSON] = [
            "label": .string(label),
            "start": .number(start),
            "duration": .number(duration),
        ]
        if let templateId { body["templateId"] = .string(templateId) }
        return try await post("/api/edits/\(id)/captions", .object(body))
    }
    public func restoreCaptionSnapshot(id: String, snapshot: JSON) async throws -> JSON {
        try await put("/api/edits/\(id)/captions/snapshot", snapshot)
    }
    public func updateCaption(id: String, captionId: String, label: String, start: Double? = nil, duration: Double? = nil) async throws -> JSON {
        var body: [String: JSON] = ["label": .string(label)]
        if let start { body["start"] = .number(start) }
        if let duration { body["duration"] = .number(duration) }
        let encodedId = captionId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? captionId
        return try await patch("/api/edits/\(id)/captions/\(encodedId)", .object(body))
    }
    public func deleteCaption(id: String, captionId: String) async throws -> JSON {
        let encodedId = captionId.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? captionId
        return try await delete("/api/edits/\(id)/captions/\(encodedId)")
    }
    public func fetchSFXCatalog() async throws -> [SFXItem] { try await get("/api/studio/sfx")["sfx"].decode([SFXItem].self) }
    public func fetchStyles() async throws -> [StyleItem] { try await get("/api/studio/styles")["styles"].decode([StyleItem].self) }
    public func fetchAssets() async throws -> JSON { try await get("/api/studio/assets") }
    public func fetchTopics() async throws -> [TopicItem] { try await get("/api/topics")["topics"].decode([TopicItem].self) }
    public func createTopic(_ body: JSON) async throws -> JSON { try await post("/api/topics", body) }
    public func extractNotes(_ body: JSON) async throws -> JSON { try await post("/api/topics/extract-notes", body) }
    public func launchTopic(id: String, body: JSON) async throws -> JSON { try await post("/api/topics/\(id)/launch", body) }
    public func fetchCarousels() async throws -> [CarouselSummary] {
        try await get("/api/carousels")["carousels"].decode([CarouselSummary].self)
    }
    public func createCarousel(_ body: JSON) async throws -> JSON { try await post("/api/carousels", body) }
    public func fetchCarouselDetail(id: String) async throws -> CarouselDetail { try await perform("GET", "/api/carousels/\(id)") }
    public func runCarouselStep(id: String, step: String, body: JSON = [:]) async throws -> JSON {
        try await post("/api/carousels/\(id)/\(step)", body)
    }
    public func fetchReverseEngineer() async throws -> [ReverseJob] {
        try await get("/api/reverse-engineer")["jobs"].decode([ReverseJob].self)
    }
    public func startReverseJob(_ body: JSON) async throws -> ReverseJob {
        try await post("/api/reverse-engineer", body)["job"].decode(ReverseJob.self)
    }
    public func approveReverseJob(id: String) async throws -> ReverseJob {
        try await post("/api/reverse-engineer/\(id)/approve")["job"].decode(ReverseJob.self)
    }
    public func fetchSetup() async throws -> SetupPayload { try await perform("GET", "/api/studio/setup") }
    public func relinkSkills() async throws -> JSON { try await post("/api/studio/setup/relink") }
}
