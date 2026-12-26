// The voice stays on top: effects go down under every word by themselves, and music that covers a word is refused.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { python } from '../tool.mjs';

const MIX = join(dirname(fileURLToPath(import.meta.url)), '..', 'mix.py'), skip = python() ? false : 'no Python with the speech tools on this computer';
const make = (expr, long, to) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc='${expr}':s=48000:d=${long}`, '-ac', '1', to]);
/** A voice of 500 Hz that says a loud word at 1 s and a faint one at 3 s, and an effect of 2000 Hz of the same loudness on both and in the pause at 5 s. */
function project(own) {
  const dir = mkdtempSync(join(tmpdir(), 'mix-')); mkdirSync(join(dir, 'work')); mkdirSync(join(dir, 'own'));
  make('0.4*sin(2*PI*500*t)*between(t,1,1.5)+0.1*sin(2*PI*500*t)*between(t,3,3.5)', 7, join(dir, 'work/voice.wav')); make('0.8*sin(2*PI*2000*t)', 0.4, join(dir, 'own/hit.wav')); make('0.5*sin(2*PI*900*t)', 7, join(dir, 'song.wav'));
  writeFileSync(join(dir, 'work/words.json'), JSON.stringify([{ w: 'keras', s: 1, e: 1.5 }, { w: 'pelan', s: 3, e: 3.5 }]));
  writeFileSync(join(dir, 'work/cues.json'), JSON.stringify([1.05, 3.05, 5].map((t) => ({ t, k: 'hit' }))));
  const old = { sounds: { hit: [['hit'], 'none.wav', -2, 0.4] }, soft: [], repeat: {} };
  writeFileSync(join(dir, 'sounds.json'), JSON.stringify(own ? { ...old, own: { hit: { files: ['hit'], db: -2, long: 0.4, at: 'start' } }, things: {} } : old));
  return dir;
}
const mix = (dir, own, ...more) => { mkdirSync(join(dir, 'kit/sfx'), { recursive: true }); make('0.8*sin(2*PI*2000*t)', 0.4, join(dir, 'kit/sfx/hit.wav')); return spawnSync(python(), [MIX, dir, '--sounds', join(dir, 'sounds.json'), '--kit', join(dir, 'kit'), ...(own ? ['--own', join(dir, 'own')] : []), ...more], { encoding: 'utf8' }); };
const levels = (dir) => JSON.parse(spawnSync(python(), ['-c', `import sys, json, numpy as np, soundfile as sf
x, sr = sf.read(sys.argv[1]); x = x.mean(1)
def tone(f, a, b):
    y = x[int(a*sr):int(b*sr)]; return float(abs((y * np.exp(-2j*np.pi*f*np.arange(len(y))/sr)).mean()))
print(json.dumps([[tone(500, a, a+.3), tone(2000, a, a+.3)] for a in (1.1, 3.1, 5.05)]))`, join(dir, 'work/mix.wav')], { encoding: 'utf8' }).stdout);

for (const own of [true, false]) test(`an effect never covers a word, loud or faint (${own ? "the creator's own effects" : 'the kit'})`, { skip }, () => {
  const dir = project(own);
  try {
    const r = mix(dir, own); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /every word at least (1\d|\d\d) dB above the rest/);
    const [loud, faint, pause] = levels(dir), under = ([voice, effect]) => 20 * Math.log10(voice / effect);
    assert.ok(under(loud) > 8 && under(faint) > 8, `${under(loud).toFixed(1)} and ${under(faint).toFixed(1)} dB under the words`); assert.ok(pause[1] > 2.5 * faint[1], 'in a pause it is as loud as it was made');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('music that covers a word is refused, and the message says what to give', { skip }, () => {
  const dir = project(true);
  try {
    const loud = mix(dir, true, '--music', join(dir, 'song.wav'), '--music-db', '-2'); assert.notEqual(loud.status, 0); assert.match(loud.stderr, /"pelan" at 3\.0 s is only -?\d+ dB louder .* --music-db -\d+/);
    const less = /--music-db (-\d+)/.exec(loud.stderr)[1], soft = mix(dir, true, '--music', join(dir, 'song.wav'), '--music-db', less); assert.equal(soft.status, 0, soft.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('a bright sound stays under the consonants of a word, and is as loud as it was made in a pause', { skip }, () => {
  const dir = project(true);
  try {
    // a vowel of 500 Hz with soft consonants at 3000 Hz, and a tick at 5000 Hz: far under the vowel, and still over the consonants when nobody looks at them alone
    make('(0.4*sin(2*PI*500*t)+0.02*sin(2*PI*3000*t))*(between(t,1,1.5)+between(t,3,3.5))', 7, join(dir, 'work/voice.wav')); make('0.8*sin(2*PI*5000*t)', 0.4, join(dir, 'own/hit.wav'));
    const r = mix(dir, true); assert.equal(r.status, 0, r.stderr);
    const [[, said], [, under], [, pause]] = JSON.parse(spawnSync(python(), ['-c', `import sys, json, numpy as np, soundfile as sf
x, sr = sf.read(sys.argv[1]); x = x.mean(1)
def tone(f, a): y = x[int(a*sr):int((a+.3)*sr)]; return float(abs((y * np.exp(-2j*np.pi*f*np.arange(len(y))/sr)).mean()))
print(json.dumps([[0, tone(3000, 1.1)], [0, tone(5000, 1.1)], [0, tone(5000, 5.05)]]))`, join(dir, 'work/mix.wav')], { encoding: 'utf8' }).stdout), db = (a, b) => 20 * Math.log10(a / b);
    assert.ok(db(said, under) > 5, `${db(said, under).toFixed(1)} dB under the consonants`); assert.ok(db(pause, under) > 12, 'in the pause it is heard in full');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
