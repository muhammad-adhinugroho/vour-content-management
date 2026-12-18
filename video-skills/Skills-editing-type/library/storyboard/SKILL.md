# Storyboard

An editable, portrait talking-head treatment for Vour Content. Use 1080 × 1920 at 30 fps. Keep the imported speaker and voice synchronized. All assets and notes stay in the current edit.

## Author a plan

1. Inspect the take in raw/ and its duration. Read work/words.json if present. Otherwise transcribe the actual recording with local tools before writing captions. Identify quiet space above the hair and below the chin. Check these areas again when the subject moves.
2. The app creates comp/index.html, board.js, board.css, gsap.min.js and plan.js. Edit the project's plan.js. Consult example.js in this style folder for field names and timing. Its sample copy is specific to Awareness. Derive new copy from the actual take.
3. Set file and page to short project labels. Build contiguous scenes in seconds from 0 to the root duration. Use at, until, type and optional cursors. Each cursor is [delay within scene, x, y, label]. Place its arrow tip 28 px left and 33 px above the label. Use one cursor per point of emphasis.
4. Begin with face, then choose an illustration to support each spoken claim. Return to face for the speaker’s opinion. Use 1.5–3 s for a single visual beat. Keep the dotted board stationary across changes of illustration. End on a clear conclusion or the speaker's actual call to action.
5. Captions use [start, end, [[wordStart, text, focus], ...]]. Use absolute source seconds. Set focus to 1 for a single important word. Keep lines under 28 characters when possible. Hold a short phrase during transitions. Do not let text overlap the bottom of a panel.

## Layouts

- face uses lead and title. Leave 32 px above the speaker’s hair. Move the title when framing demands it.
- phone uses lead, title, label, value and three short items. The dark rounded app surface fills 45% of the frame width. Show real screenshots for real account or product claims. The sample checklist is illustrative.
- desktop uses lead, title, label and three items for the preview, video track and secondary track. The 88% wide window has a moving playhead. For a software walkthrough replace the illustration with a real source crop and align the pointer to its control.
- map uses title and three short items. Stagger cards on the relevant spoken words.
- card uses lead, title, label and two short lines in items. Give the last word time to land.

## Review

Keep plan text plain. Check the opening, all camera moves, the smallest screen labels, and the final frame at phone size. Keep meaning clear without sound. Listen once with the screen hidden. Add quiet clicks only on actions and short air sweeps on major transitions. From comp/ run npx hyperframes check before rendering. Export a local H.264 MP4 with the voice intact and check duration, frame rate and sound.
