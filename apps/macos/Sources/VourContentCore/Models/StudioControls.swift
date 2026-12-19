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

/// Shapes the agent's raw step list for the progress panel.
public enum AgentSteps {
    public enum PhaseState: Equatable, Sendable { case done, current, stopped, pending }

    /// State of one progress phase. While running, phases before the current one are done. When idle, a finished
    /// edit has every phase done; otherwise phases before the furthest one the last run reached are done and that one stopped.
    public static func phaseState(_ phase: Int, running: Bool, current: Int, finished: Bool, reached: Int) -> PhaseState {
        if running { return phase < current ? .done : phase == current ? .current : .pending }
        if finished { return .done }
        return phase < reached ? .done : phase == reached ? .stopped : .pending
    }

    /// Highest phase any step reached (0 when there are none).
    public static func reached(_ steps: [JSON]) -> Int { steps.map { $0["phase"].int }.max() ?? 0 }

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
