import Foundation

/// Recursive payload for extensible agent, scene and slide data.
public enum JSON: Codable, Sendable, Hashable, ExpressibleByStringLiteral, ExpressibleByBooleanLiteral,
                  ExpressibleByIntegerLiteral, ExpressibleByFloatLiteral, ExpressibleByDictionaryLiteral,
                  ExpressibleByArrayLiteral, ExpressibleByNilLiteral {
    case string(String), number(Double), bool(Bool), object([String:JSON]), array([JSON]), null
    public init(stringLiteral value: String) { self = .string(value) }
    public init(booleanLiteral value: Bool) { self = .bool(value) }
    public init(integerLiteral value: Int) { self = .number(Double(value)) }
    public init(floatLiteral value: Double) { self = .number(value) }
    public init(dictionaryLiteral values: (String,JSON)...) { self = .object(Dictionary(values, uniquingKeysWith: { _,new in new })) }
    public init(arrayLiteral values: JSON...) { self = .array(values) }
    public init(nilLiteral: ()) { self = .null }
    public var object: [String:JSON] { if case .object(let o) = self { return o }; return [:] }
    public var array: [JSON] { if case .array(let a) = self { return a }; return [] }
    public var string: String { if case .string(let s) = self { return s }; return "" }
    public var bool: Bool { if case .bool(let b) = self { return b }; return false }
    public var double: Double { if case .number(let n) = self { return n }; return 0 }
    public var int: Int { Int(exactly: double.rounded(.towardZero)) ?? 0 }
    public subscript(_ key: String) -> JSON {
        get { object[key] ?? .null }
        set { var o = object; o[key] = newValue; self = .object(o) }
    }
    public subscript(_ index: Int) -> JSON { array.indices.contains(index) ? array[index] : .null }

    public init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if c.decodeNil() { self = .null }
        else if let value = try? c.decode(Bool.self) { self = .bool(value) }
        else if let value = try? c.decode(Double.self) { self = .number(value) }
        else if let value = try? c.decode(String.self) { self = .string(value) }
        else if let value = try? c.decode([JSON].self) { self = .array(value) }
        else { self = try .object(c.decode([String:JSON].self)) }
    }
    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .null: try c.encodeNil()
        case .string(let s): try c.encode(s)
        case .number(let n): try c.encode(n)
        case .bool(let b): try c.encode(b)
        case .array(let a): try c.encode(a)
        case .object(let o): try c.encode(o)
        }
    }
    public static func encode(_ value: some Encodable) throws -> Self {
        try JSONDecoder().decode(Self.self, from: JSONEncoder().encode(value))
    }
    public func decode<T: Decodable>(_ type: T.Type) throws -> T {
        try JSONDecoder().decode(type, from: JSONEncoder().encode(self))
    }
}

public struct EditSummary: Codable, Sendable, Identifiable {
    public let id, title, mode, styleSlug, projectDir, status, activeVersion: String
    public let topicId, dueAt: String?
    public let durationSec, createdAt, updatedAt: Double
    public let hasLivePreview, isWorking: Bool?
    public let renderedCount: Int?
}
public struct EditDetailResponse: Codable, Sendable {
    public let edit: EditSummary
    public let entries, videos, sessions, progressSteps: [JSON]
    public let versions: [String]
    public let timeline: JSON
    public let activeRun: JSON?
    public let agents: [AgentCatalogItem]
}
public struct AgentCatalogItem: Codable, Sendable, Identifiable {
    public let id, label, shortLabel, mode, note: String
    public let binPath: String?
    public let available: Bool
}
public struct StyleItem: Codable, Sendable, Identifiable {
    public var id: String { slug }
    public let slug, title, group, desc: String
    public let skillDir: String?
}
public struct AudioUpload: Codable, Sendable {
    public let relPath: String
    public let duration: Double
    public let waveform: [Double]
}
public struct SFXItem: Codable, Hashable, Sendable, Identifiable {
    public var id: String { filename }
    public let name, filename, url: String
    public let bytes: Int
    public let duration: Double?
}
public struct HomePayload: Codable, Sendable {
    public let counts: [String:Int]
    public let stock, scheduled: [JSON]
}
public struct TopicItem: Codable, Sendable, Identifiable {
    public let id, title, category, formatTarget, status, description, angle, targetAudienceFit, source: String
    public let keywords: [String]
    public let relatedProductId, carouselId, editId, dueAt: String?
    public let priority, createdAt, updatedAt: Double
}
public struct CarouselSummary: Codable, Sendable, Identifiable {
    public let id, title, model, status: String
    public let slides: [JSON]
    public let topicId, dueAt, briefMd, caption: String?
    public let slideCount: Int?
    public let plan: JSON?
    public let evidence: [JSON]?
    public let hashtags: [String]?
    public let createdAt, updatedAt: Double
}
public struct CarouselDetail: Codable, Sendable {
    public let carousel: CarouselSummary
    public let revisionMemory: [JSON]
    public let previewHtml: JSON?
}
public struct ReverseJob: Codable, Sendable, Identifiable {
    public let id, styleSlug, styleName, baseEngine, agent, status, studySummary, workDir: String
    public let testTakePath, cutSheetUrl: String?
    public let showPlanFirst: Bool
    public let stage: Int
    public let refs, signatureMoves, logs: [String]
    public let scorecard: JSON?
    public let createdAt, updatedAt: Double
}
public struct SetupPayload: Codable, Sendable {
    public let tools, agents: [JSON]
    public let installedSkillsCount: Int
    public let rootDir: String
}
