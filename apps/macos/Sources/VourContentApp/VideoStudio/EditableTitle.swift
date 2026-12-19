import SwiftUI
import VourContentCore

/// Header title: double-click turns it into a text field. Return or leaving the field saves, Escape cancels.
struct EditableTitle: View {
  let title: String
  let save: (String) -> Void
  @State private var editing = false
  @State private var draft = ""
  @FocusState private var focused: Bool

  var body: some View {
    Group {
      if editing {
        TextField("Title", text: $draft)
          .studioTextField()
          .focused($focused)
          .onSubmit(commit)
          .onExitCommand { editing = false }
          .onChange(of: focused) { _, isFocused in if !isFocused && editing { commit() } }
          .onAppear { focused = true }
          .accessibilityLabel("Video title")
      } else {
        Text(title).font(.headline).lineLimit(1)
          .frame(maxWidth: .infinity, alignment: .leading)
          .windowDragArea()
          .highPriorityGesture(
            TapGesture(count: 2).onEnded {
              draft = title
              editing = true
            }
          )
          .help("Double-click to rename")
          .accessibilityAddTraits(.isButton)
          .accessibilityHint("Double-click to rename")
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func commit() {
    editing = false
    if let renamed = EditTitle.committed(draft, current: title) { save(renamed) }
  }
}
