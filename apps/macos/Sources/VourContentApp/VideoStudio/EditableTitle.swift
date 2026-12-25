import SwiftUI
import VourContentCore

/// Header title: double-click turns it into a text field. Return or leaving the field saves, Escape cancels.
struct EditableTitle: View {
  let title: String
  let save: (String) -> Void
  @Environment(\.colorScheme) private var scheme
  @State private var editing = false
  @State private var draft = ""
  @FocusState private var focused: Bool

  var body: some View {
    let theme: VCMTheme = scheme == .dark ? .dark : .light
    let shape = RoundedRectangle(cornerRadius: 6, style: .continuous)
    Group {
      if editing {
        TextField("Title", text: $draft)
          .textFieldStyle(.plain)
          .font(.system(size: 13, weight: .medium))
          .padding(.horizontal, 8)
          .frame(height: DeskUI.toolbarControl)
          .background(theme.card, in: shape)
          .overlay(shape.strokeBorder(theme.lineStrong).allowsHitTesting(false))
          .studioTextField()
          .focused($focused)
          .onSubmit(commit)
          .onExitCommand { editing = false }
          .onChange(of: focused) { _, isFocused in if !isFocused && editing { commit() } }
          .onAppear { focused = true }
          .accessibilityLabel("Video title")
      } else {
        Text(title)
          .font(.system(size: 13, weight: .medium))
          .foregroundStyle(theme.fg.opacity(0.9))
          .lineLimit(1)
          .frame(maxWidth: .infinity, alignment: .leading)
          .frame(height: DeskUI.toolbarControl)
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
