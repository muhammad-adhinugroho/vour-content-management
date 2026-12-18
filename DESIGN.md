# Vour Content Management — Design Direction (`DESIGN.md`)

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Reading This As
Local creative production workstation (video editor, reverse-engineering frame lab, and carousel deck studio) for a technical creator (`@muhammad.adhinugroho`), in a monochrome editorial studio visual language anchored to the 5 Final Phase reference screenshots.

## Visual Tokens
| Token | Dark Mode (Default) | White Mode (Toggle) | Reason (`antislop` R-31) |
| --- | --- | --- | --- |
| `--bg` | `#050505` | `#f5f5f4` | Maximum tonal separation so the 9:16/16:9 video preview or 4:5 slide deck owns all saturated color. |
| `--panel` | `#0c0c0c` | `#ffffff` | Separates persistent navigation, progress, and inspector panes cleanly without soft drop shadows. |
| `--panel-2` | `#131313` | `#efefed` | Distinguishes interactive inputs, step cards, and nested surfaces from the host panel. |
| `--line` | `rgba(255, 255, 255, 0.08)` | `rgba(0, 0, 0, 0.09)` | Crisp 1px structural framing matching the 3-pane workspace grid. |
| `--line-strong` | `rgba(255, 255, 255, 0.18)` | `rgba(0, 0, 0, 0.22)` | Hover borders and focus rings (`:focus-visible`) that stay keyboard-obvious. |
| `--fg` | `#f2f2f2` | `#111111` | >15:1 contrast for extended editing sessions. |
| `--muted` | `#9e9e9e` | `#575757` | >=6.5:1 WCAG AA contrast for secondary labels and timecodes. |
| `--accent` | `#ffffff` (fg `#090909`) | `#111111` (fg `#ffffff`) | Single high-contrast monochrome active state for active nav pills, switches, and primary CTAs. |
| `--mark` | `#ff5a36` | `#d94826` | Reserved strictly for live frame circle annotations and active recording/timeline markers. |
| `--ok` / `--warn` / `--bad` | `#4ade80` / `#fbbf24` / `#f87171` | `#15803d` / `#b45309` / `#b91c1c` | Semantic execution status only (tool checks, active progress, errors). |

## Radius Scale & Typography
- **Window** uses a hidden title bar with native macOS window controls. Leave 36 pt above the sidebar brand and page title, and 80 pt before the first editor toolbar button. Keep the Vourdev artwork in its original colors.
- **Spacing** uses 32 pt page margins, 20 pt between sections, 16 pt panel insets, 12 pt between related elements and 8 pt within compact groups.
- **Radii** use 18 pt for panels, 10 pt for controls, fields, chips and nested cards, and 4 pt for timeline clips.
- **Control height** is 34 pt for actions, fields and filters, 30 pt for compact actions and 38 pt for sidebar rows.
- **Typography** uses the native macOS system font with tabular figures for timecodes and counters.
- **Copywriting**: Clean punctuation only (no em-dashes, no buzzword pills, no invented metrics). Every metric reflects live SQLite or FFmpeg/HyperFrames measurements.

## macOS control and popup behavior

- Apply `deskControls` to each window. Use `deskPopover` for app-owned floating panels so the panel follows the selected Light or Dark appearance even when macOS uses the opposite setting.
- Use `ScheduleField` for publishing. Show an empty prompt until a date is set. Format dates in Jakarta time with a 24-hour clock and a visible WIB label. Browsing, dismissal and cancellation must leave the saved value untouched.
- Use shared button, toggle and field styles. Avoid nesting a system picker inside another field background. Keep system file panels and destructive confirmation dialogs native.
- Verify both themes at 1100 × 700 and 1420 × 860. Check long titles, empty values, keyboard focus, invalid time entry and rollover into the next month.

## Loading and feedback

- Keep navigation and the page title visible while loading. Use placeholders that match the rows, cards or editor panes being fetched. Show counts and empty lists only after a successful response.
- Preserve existing content during refresh. Show progress in the initiating control or affected row, keeping its dimensions stable. Keep model discovery, thumbnails and previews independent of page loading.
- Respect Reduce Motion. Give first-load failures a Retry action and keep the current content available after a failed refresh.
