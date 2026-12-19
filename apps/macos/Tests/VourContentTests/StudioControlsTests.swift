import XCTest

@testable import VourContentCore

final class StudioControlsTests: XCTestCase {
  func testTitleCommitTrimsAndRejectsNoOps() {
    XCTAssertEqual(EditTitle.committed("  New name  ", current: "Old"), "New name")
    XCTAssertNil(EditTitle.committed("   ", current: "Old"), "empty is never saved")
    XCTAssertNil(EditTitle.committed("Old", current: "Old"), "unchanged is not a change")
    XCTAssertNil(EditTitle.committed(" Old ", current: "Old"), "unchanged after trimming")
    XCTAssertNil(EditTitle.committed(String(repeating: "x", count: EditTitle.maxLength + 1), current: "Old"))
    XCTAssertEqual(EditTitle.committed(String(repeating: "x", count: EditTitle.maxLength), current: "Old")?.count, EditTitle.maxLength)
  }

  private func decode(_ body: String) throws -> [JSON] {
    try JSONDecoder().decode(JSON.self, from: Data(body.utf8)).array
  }

  func testStepsGroupUnderTheirPhaseInOrder() throws {
    let phases = try decode(#"[{"step":1,"label":"Checking"},{"step":2,"label":"Planning"},{"step":4,"label":"Building"}]"#)
    let steps = try decode(
      #"""
      [{"id":"a","label":"Reading plan.js","phase":2},
       {"id":"b","label":"Editing index.html","phase":4},
       {"id":"c","label":"Building the plan (va build)","phase":4},
       {"id":"d","label":"Searching files","phase":2}]
      """#)
    let groups = AgentSteps.groups(steps: steps, phases: phases)
    XCTAssertEqual(groups.map(\.phase), [1, 2, 4], "every known phase is listed, in order")
    XCTAssertEqual(groups[0].steps.count, 0)
    XCTAssertEqual(groups[1].label, "Planning")
    XCTAssertEqual(groups[1].steps.map { $0["id"].string }, ["a", "d"], "chronological inside a phase")
    XCTAssertEqual(groups[2].steps.map { $0["id"].string }, ["b", "c"])
  }

  func testStepsWithoutPhaseJoinThePreviousOneAndUnknownPhasesAreKept() throws {
    let phases = try decode(#"[{"step":1,"label":"Checking"},{"step":2,"label":"Planning"}]"#)
    let steps = try decode(
      #"""
      [{"id":"a","label":"x","phase":2},
       {"id":"b","label":"text line"},
       {"id":"c","label":"y","phase":9}]
      """#)
    let groups = AgentSteps.groups(steps: steps, phases: phases)
    XCTAssertEqual(groups.first { $0.phase == 2 }?.steps.map { $0["id"].string }, ["a", "b"])
    XCTAssertEqual(groups.last?.phase, 9, "a phase the list does not know still shows its steps")
    XCTAssertEqual(groups.last?.steps.map { $0["id"].string }, ["c"])
    XCTAssertEqual(AgentSteps.groups(steps: [], phases: []).count, 0)
    let first = try decode(#"[{"id":"z","label":"no phase at all"}]"#)
    XCTAssertEqual(AgentSteps.groups(steps: first, phases: phases).first?.steps.count, 1, "a leading step with no phase lands in phase 1")
  }

  func testIconNamesCoverEveryStepType() {
    for type in ["read", "write", "search", "run", "render", "check", "skill", "plan", "unknown", ""] {
      XCTAssertFalse(AgentSteps.symbol(for: type).isEmpty)
    }
    XCTAssertNotEqual(AgentSteps.symbol(for: "read"), AgentSteps.symbol(for: "write"))
  }
}

final class EditSelectionTests: XCTestCase {
  func testToggleSelectAllAndClear() {
    var selection = EditSelection()
    XCTAssertEqual(selection.count, 0)
    selection.toggle("a")
    selection.toggle("b")
    XCTAssertTrue(selection.contains("a") && selection.contains("b"))
    selection.toggle("a")
    XCTAssertFalse(selection.contains("a"))
    XCTAssertEqual(selection.count, 1)
    selection.selectAll(["a", "b", "c"])
    XCTAssertEqual(selection.count, 3)
    XCTAssertTrue(selection.allSelected(of: ["a", "b", "c"]))
    XCTAssertFalse(selection.allSelected(of: ["a", "b", "c", "d"]))
    XCTAssertFalse(selection.allSelected(of: []), "nothing to select is not 'all selected'")
    selection.clear()
    XCTAssertEqual(selection.count, 0)
  }

  func testPruneDropsIdsThatNoLongerExistAndKeepsOrderStable() {
    var selection = EditSelection()
    selection.selectAll(["a", "b", "c"])
    selection.prune(keeping: ["b", "c", "d"])
    XCTAssertEqual(selection.ids, ["b", "c"])
    XCTAssertEqual(selection.ordered(in: ["d", "c", "b", "a"]), ["c", "b"], "follows the list order, not insertion order")
  }
}
