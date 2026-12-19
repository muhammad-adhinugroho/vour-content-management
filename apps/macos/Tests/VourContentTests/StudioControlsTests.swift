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

final class PhaseStateTests: XCTestCase {
  func testRunningRunMarksEarlierDoneCurrentActiveRestPending() {
    XCTAssertEqual(AgentSteps.phaseState(1, running: true, current: 3, finished: false, reached: 3), .done)
    XCTAssertEqual(AgentSteps.phaseState(3, running: true, current: 3, finished: false, reached: 3), .current)
    XCTAssertEqual(AgentSteps.phaseState(5, running: true, current: 3, finished: false, reached: 3), .pending)
  }

  func testIdleRunUsesFinishedStatusOrHowFarTheLastRunGot() {
    XCTAssertEqual(AgentSteps.phaseState(6, running: false, current: 0, finished: true, reached: 0), .done)
    XCTAssertEqual(AgentSteps.phaseState(2, running: false, current: 0, finished: false, reached: 4), .done)
    XCTAssertEqual(AgentSteps.phaseState(4, running: false, current: 0, finished: false, reached: 4), .stopped, "the phase a stopped run was in")
    XCTAssertEqual(AgentSteps.phaseState(5, running: false, current: 0, finished: false, reached: 4), .pending)
    XCTAssertEqual(AgentSteps.phaseState(1, running: false, current: 0, finished: false, reached: 0), .pending, "never started")
  }

  func testReachedIsTheHighestPhaseInTheSteps() throws {
    let steps = try JSONDecoder().decode(JSON.self, from: Data(#"[{"phase":2},{"phase":4},{"label":"x"},{"phase":3}]"#.utf8)).array
    XCTAssertEqual(AgentSteps.reached(steps), 4)
    XCTAssertEqual(AgentSteps.reached([]), 0)
  }
}

final class ChatTimelineTests: XCTestCase {
  func testGroupsConsecutiveStepsIntoOneAgentBlockBetweenMessages() throws {
    let entries = try JSONDecoder().decode(JSON.self, from: Data(
      #"""
      [{"kind":"note","text":"bigger title","ts":1},
       {"kind":"run","agent":"claude","ts":2},
       {"kind":"step","label":"Reading plan.js","type":"read","ts":3},
       {"kind":"step","label":"Editing index.html","type":"write","ts":4},
       {"kind":"reply","text":"Done.","ok":true,"ts":5},
       {"kind":"run","agent":"claude","ts":6},
       {"kind":"step","label":"Building","type":"run","ts":7},
       {"kind":"stopped","ts":8}]
      """#.utf8)).array
    let items = ChatTimeline.items(entries)
    XCTAssertEqual(items.map(\.kind), [.note, .steps, .reply, .steps, .stopped])
    XCTAssertEqual(items[1].steps.map { $0["label"].string }, ["Reading plan.js", "Editing index.html"])
    XCTAssertEqual(items[1].agent, "claude")
    XCTAssertEqual(items[2].text, "Done.")
    XCTAssertEqual(items[3].steps.count, 1)
    XCTAssertEqual(Set(items.map(\.id)).count, items.count, "stable unique ids for scrolling")
    XCTAssertTrue(ChatTimeline.items([]).isEmpty)
  }
}
