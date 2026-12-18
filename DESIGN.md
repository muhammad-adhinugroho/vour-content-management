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
- **Radii**: Workspace panes `16px`, Upload dropzone `18px`, Cards & code blocks `12px`, Controls & inputs `10px`, Segmented toggles & primary CTA `999px`. Deliberate hierarchy replaces uniform pill styling.
- **Typography**: `Geist` (sans) for interface clarity and `Geist Mono` (`tabular-nums`) for timecodes (`0:03.6 / 0:29.2`), frame indices, LUFS telemetry, and master prompt specs.
- **Copywriting**: Clean punctuation only (no em-dashes, no buzzword pills, no invented metrics). Every metric reflects live SQLite or FFmpeg/HyperFrames measurements.
