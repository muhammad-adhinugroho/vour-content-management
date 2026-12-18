import XCTest

@testable import VourContentApp

final class ModuleSessionTests: XCTestCase {
  @MainActor func testFirstLoadFailureCanRetry() async {
    let session = ModuleSession()
    XCTAssertTrue(session.loading)
    await session.load { throw URLError(.timedOut) }
    XCTAssertFalse(session.loading)
    XCTAssertTrue(session.blocked)
    XCTAssertNotNil(session.error)

    session.retry()
    XCTAssertTrue(session.loading)
    XCTAssertNil(session.error)
    XCTAssertEqual(session.attempt, 1)
    await session.load { session.data = ["count": 3] }
    XCTAssertTrue(session.ready)
    XCTAssertFalse(session.blocked)
    XCTAssertEqual(session.data["count"].int, 3)
  }

  @MainActor func testRefreshFailureKeepsContentAndRejectsDuplicateAction() async {
    let session = ModuleSession()
    await session.load { session.data = ["count": 5] }
    session.run(.refresh) { throw URLError(.notConnectedToInternet) }
    session.run(.refresh) { XCTFail("A refresh is already running") }
    XCTAssertEqual(session.busy, .refresh)
    XCTAssertFalse(session.loading)
    while session.busy != nil { await Task.yield() }
    XCTAssertNotNil(session.error)
    XCTAssertTrue(session.ready)
    XCTAssertEqual(session.data["count"].int, 5)
  }

  @MainActor func testCancelledLoadDoesNotDisplayFailure() async {
    let session = ModuleSession()
    let load = Task { @MainActor in
      await session.load {
        try await Task.sleep(for: .seconds(1))
      }
    }
    load.cancel()
    await load.value
    XCTAssertNil(session.error)
    XCTAssertFalse(session.ready)
  }
}
