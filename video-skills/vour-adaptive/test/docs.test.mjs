import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGISTERS, SWAP_H } from '../lib/registers.mjs';
import { SFX_DEFAULTS } from '../lib/sfx.mjs';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const skill = read('../SKILL.md');
const registers = read('../reference/registers.md');
const cli = read('../scripts/va.mjs');

test('SKILL.md has frontmatter with name and a description', () => {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(skill);
  assert.ok(m, 'frontmatter block');
  assert.match(m[1], /^name: vour-adaptive$/m);
  const desc = /^description:\s*(?:>-?\s*\n)?([\s\S]+)/m.exec(m[1])?.[1].replace(/\s+/g, ' ').trim();
  assert.ok(desc && desc.length > 40, 'non-empty description');
  for (const needle of ['talking head', 'screen', 'Indonesian', 'register', 'vour adaptive', 'adaptive edit']) {
    assert.ok(desc.includes(needle), `description mentions "${needle}"`);
  }
});

test('SKILL.md stays short enough to read', () => {
  assert.ok(skill.split('\n').length <= 260, 'under ~250 lines');
});

test('registers.md covers every register', () => {
  for (const r of REGISTERS) assert.ok(registers.includes('`' + r + '`'), `register ${r} in registers.md`);
});

test('SKILL.md mentions every CLI command', () => {
  const cmds = [...cli.matchAll(/cmd === '(\w+)'/g)].map((m) => m[1]);
  assert.ok(cmds.length >= 9, `found commands: ${cmds}`);
  for (const c of cmds) assert.ok(new RegExp(`(va\\.mjs|\\$VA) ${c}\\b`).test(skill), `command ${c} in SKILL.md`);
});

test('registers.md lists every SFX default file', () => {
  for (const f of new Set(Object.values(SFX_DEFAULTS))) assert.ok(registers.includes(f), `sfx ${f} in registers.md`);
});

test('registers.md and SKILL.md carry every 16:9 swap', () => {
  for (const [from, to] of Object.entries(SWAP_H)) {
    for (const [name, doc] of [['registers.md', registers], ['SKILL.md', skill]]) {
      assert.ok(new RegExp('`' + from + '`\\s*\\|\\s*`' + to + '`').test(doc), `swap ${from} → ${to} in ${name}`);
    }
  }
});

test('the template names its authoring skill and ships an OFL licence beside every font', async () => {
  const { readdirSync } = await import('node:fs');
  assert.equal(JSON.parse(read('../template/comp/hyperframes.json')).authoringSkill, 'vour-adaptive');
  const dir = new URL('../template/comp/assets/fonts/', import.meta.url);
  const files = readdirSync(dir);
  const licences = files.filter((f) => f.endsWith('.LICENSE.txt'));
  for (const font of files.filter((f) => f.endsWith('.woff2'))) {
    const licence = licences.find((l) => font.startsWith(l.replace('.LICENSE.txt', '')));
    assert.ok(licence, `licence for ${font}`);
    const text = readFileSync(new URL(licence, dir), 'utf8');
    assert.match(text, /^Copyright /);
    assert.match(text, /SIL OPEN FONT LICENSE Version 1\.1/);
  }
});
