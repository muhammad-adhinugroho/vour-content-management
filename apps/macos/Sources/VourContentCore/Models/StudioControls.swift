import Foundation

/// Rules for renaming an edit from the Studio header.
public enum EditTitle {
    public static let maxLength = 120

    /// The title to save, or nil when nothing should be sent: empty, unchanged or too long.
    public static func committed(_ draft: String, current: String) -> String? {
        let title = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !title.isEmpty, title.count <= maxLength, title != current.trimmingCharacters(in: .whitespacesAndNewlines) else { return nil }
        return title
    }
}

public struct AgentStepGroup: Equatable, Sendable {
    public let phase: Int
    public let label: String
    public let steps: [JSON]
}

/// Shapes the agent's raw step list for the progress panel.
public enum AgentSteps {
    /// Groups steps under the engine's progress phases. Every known phase is listed even when empty,
    /// a step without a phase joins the one before it, and a phase the list does not know is appended.
    public static func groups(steps: [JSON], phases: [JSON]) -> [AgentStepGroup] {
        var order = phases.map { $0["step"].int }.filter { $0 > 0 }
        var labels = Dictionary(phases.map { ($0["step"].int, $0["label"].string) }, uniquingKeysWith: { first, _ in first })
        var buckets = [Int: [JSON]]()
        var previous = order.first ?? 1
        for step in steps {
            let own = step["phase"].int
            let phase = own > 0 ? own : previous
            previous = phase
            buckets[phase, default: []].append(step)
            if !order.contains(phase) { order.append(phase) }
        }
        order.sort()
        return order.map { AgentStepGroup(phase: $0, label: labels[$0] ?? "Step \($0)", steps: buckets[$0] ?? []) }
    }

    /// SF Symbol for a step type from the engine (`describeStep`).
    public static func symbol(for type: String) -> String {
        switch type {
        case "read": "doc.text"
        case "write": "pencil"
        case "search": "magnifyingglass"
        case "render": "film"
        case "check": "checkmark.seal"
        case "skill": "sparkles"
        case "plan": "list.bullet"
        default: "terminal"
        }
    }
}

/// Which edits are ticked in "Your edits" while selecting.
public struct EditSelection: Equatable, Sendable {
    public private(set) var ids = Set<String>()
    public init() {}
    public var count: Int { ids.count }
    public func contains(_ id: String) -> Bool { ids.contains(id) }
    public mutating func toggle(_ id: String) { if !ids.insert(id).inserted { ids.remove(id) } }
    public mutating func selectAll(_ all: [String]) { ids = Set(all) }
    public mutating func clear() { ids.removeAll() }
    /// Forgets ids that are no longer in the list (for example after a delete or a refresh).
    public mutating func prune(keeping all: [String]) { ids.formIntersection(all) }
    public func allSelected(of all: [String]) -> Bool { !all.isEmpty && all.allSatisfy(ids.contains) }
    /// Selected ids in the order the list shows them.
    public func ordered(in all: [String]) -> [String] { all.filter(ids.contains) }
}
