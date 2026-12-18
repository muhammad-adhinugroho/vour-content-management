import { execFileSync } from 'node:child_process'
// Finder and npm use the same engine supervisor and shutdown path.
execFileSync('npm', ['run', 'macos:open'], { stdio: 'inherit' })
