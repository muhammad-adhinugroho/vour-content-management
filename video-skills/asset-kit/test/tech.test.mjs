// Logos, the tech set's stager and the text reader.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BRAND_CATALOG, cleanSvg, findBrands } from '../brands.mjs';

const KIT = dirname(dirname(fileURLToPath(import.meta.url)));
const root = mkdtempSync(join(tmpdir(), 'tech-kit-'));
// the real models are not in git, so the stager gets a stand-in with its line in the credits table
process.env.VCM_MODELS_DIR = join(root, 'Models');
// Google's own icons are not in git either: a stand-in for one of them
process.env.VCM_LOGOS_DIR = join(root, 'Logos');
const { logoOf, readLines, stageTech } = await import('../tech.mjs');
before(() => {
  mkdirSync(process.env.VCM_MODELS_DIR); mkdirSync(process.env.VCM_LOGOS_DIR);
  for (const id of ['gmail', 'chrome']) writeFileSync(join(process.env.VCM_LOGOS_DIR, `${id}.svg`), '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 640 640"><rect width="640" height="640"/></svg>\n');
  writeFileSync(join(process.env.VCM_MODELS_DIR, 'macbook-pro-m3-rigged.glb'), 'glTF');
  writeFileSync(join(process.env.VCM_MODELS_DIR, 'ATTRIBUTION.md'), '| `macbook-pro-m3-rigged.glb` | MacBook Pro | [someone](https://example.com) | CC-BY 4.0 | notes |\n');
});
after(() => rmSync(root, { recursive: true, force: true }));

test('every logo has a drawing, colours, a source and a listed licence', () => {
  assert.equal(new Set(BRAND_CATALOG.map((b) => b.id)).size, BRAND_CATALOG.length);
  const licences = readFileSync(join(KIT, 'brands/LICENSES.md'), 'utf8');
  for (const b of BRAND_CATALOG) {
    assert.ok(b.words.length && b.title, b.id);
    if (b.official) assert.match(b.official.source, /^(help|brand|about|web:https):\S+$/, b.id);
    if (!b.source) { assert.ok(b.official, b.id); continue; }
    const svg = readFileSync(join(KIT, 'brands', `${b.id}.svg`), 'utf8');
    assert.match(svg, /^<svg [^>]*viewBox="[^"]+"/, b.id);
    assert.doesNotMatch(svg, /currentColor|<script|href="http/, b.id);
    for (const [, prefix] of svg.matchAll(/\s([a-z]+):[a-z-]+=/gi)) if (!['xml', 'xmlns'].includes(prefix)) assert.ok(svg.includes(`xmlns:${prefix}=`), `${b.id}: ${prefix}: is not declared, a browser will not draw it`);
    assert.match(b.tile, /^#[0-9A-F]{6}$/i, b.id);
    assert.match(b.source, /^(lobe|simple|devicon|thesvg):/, b.id);
    if (b.credit) assert.ok(licences.includes(b.credit), `${b.id}: ${b.credit} is not in LICENSES.md`);
  }
  assert.deepEqual(readdirSync(join(KIT, 'brands')).filter((f) => f.endsWith('.svg')).sort(), BRAND_CATALOG.filter((b) => b.source).map((b) => `${b.id}.svg`).sort());
});

test('a line finds its logos, as spoken, misheard, and the more exact name first', () => {
  const ids = (s) => findBrands(s).map((b) => b.id);
  assert.deepEqual(ids('mulai dari Claude, ChatGPT, dan juga Gemini').sort(), ['claude', 'gemini', 'openai']);
  assert.equal(ids('pakai klod kode di terminal')[0], 'claude-code');
  assert.equal(ids('coba cet gpt')[0], 'openai');
  assert.equal(ids('Repo open source di git hub')[0], 'github');
  assert.deepEqual(ids('kalian mau buat apa nih guys'), []);
  assert.ok(!ids('kita bahas metadata').includes('meta'), 'a name inside another word is not that name');
  assert.deepEqual(ids('simpan di google drive'), ['google-drive', 'google']);
  assert.ok(findBrands('zoom sedikit ke sini').every((b) => b.loose), 'an everyday word is marked as one');
});

test('a brand\'s own artwork is used when it is on this computer', () => {
  assert.equal(logoOf('gmail').file, join(process.env.VCM_LOGOS_DIR, 'gmail.svg'));
  assert.deepEqual([logoOf('chrome').ink, logoOf('chrome').file.startsWith(root)], [null, true]);
  assert.deepEqual([logoOf('youtube').ink, logoOf('youtube').file.startsWith(KIT)], ['#FF0000', true], 'else the drawing of the kit');
  assert.deepEqual(BRAND_CATALOG.filter((b) => b.official?.tile !== '#FFFFFF' && b.official).map((b) => b.id), ['inworld'], 'a mark on its own dark tile keeps that tile');
  assert.equal(logoOf('google-docs'), null);
  assert.equal(logoOf('nothing'), null);
  assert.throws(() => stageTech(join(root, 'x'), { logos: ['google-docs'] }), /Google Docs logo is not on this computer.*official\.mjs/s);
});

test('a drawing keeps what a browser needs to show it', () => {
  assert.equal(cleanSvg('<svg width="20" height="10" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><!-- x --><title>T</title>\n<use xlink:href="#a"/></svg>', { ink: null }), '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 20 10" xmlns:xlink="http://www.w3.org/1999/xlink" fill="none"><use xlink:href="#a"/></svg>\n');
  assert.equal(cleanSvg('<svg viewBox="0 0 24 24" fill="currentColor"><path fill="currentColor" d="M0 0"/></svg>', { ink: '#112233' }), '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 24 24" fill="#112233"><path fill="#112233" d="M0 0"/></svg>\n');
});

test('stageTech puts only what was asked for into the page, and names the credits', async () => {
  const page = join(root, 'comp'); mkdirSync(page, { recursive: true });
  const credits = stageTech(page, { logos: ['claude', 'php'], models: ['laptop'] });
  assert.equal(credits.length, 2); assert.match(credits.join(), /PHP logo.*MacBook Pro: someone, CC-BY 4\.0/);
  const { TECH } = await import(pathToFileURL(join(page, 'assets/tech/tech-data.js')).href);
  assert.deepEqual([Object.keys(TECH.logos), Object.keys(TECH.models)], [['claude', 'php'], ['macbook-pro-m3-rigged']]);
  for (const f of [TECH.logos.claude.src, TECH.logos.claude.tileSrc, ...Object.values(TECH.models), 'assets/tech/tech.js', 'assets/tech/vendor/loaders/GLTFLoader.js']) assert.ok(existsSync(join(page, f)), f);
  stageTech(page, { logos: ['openai'] });
  assert.ok(!existsSync(join(page, 'assets/tech/logos/claude.svg')), 'the last build\'s logos are gone');
  assert.throws(() => stageTech(page, { logos: ['chatgpt'] }), /no logo "chatgpt".*openai/);
  assert.throws(() => stageTech(page, { models: ['spaceship'] }), /no model spaceship/);
  assert.throws(() => stageTech(page, { pictures: ['missing.png'] }), /no picture/);
});

test('a phrase is found on a screenshot, also across two lines', { skip: process.platform !== 'darwin' && 'needs macOS' }, async () => {
  const svg = join(root, 'page.svg'), png = join(root, 'page.png');
  writeFileSync(svg, `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><rect width="1200" height="600" fill="#fff"/><g font-family="Helvetica" font-size="52" fill="#111"><text x="100" y="150">An open source coding agent</text><text x="100" y="240">that runs locally on your Mac</text></g></svg>`);
  assert.equal(spawnSync('sips', ['-s', 'format', 'png', svg, '--out', png]).status, 0);
  const cache = join(root, 'lines/page.json'), read = readLines(png, cache);
  assert.deepEqual(read.lines.map((l) => l.text), ['An open source coding agent', 'that runs locally on your Mac']);
  assert.ok(existsSync(cache));
  // screen.js is a page module; its phrase search is plain arithmetic, so run it here without its page imports
  const src = readFileSync(join(KIT, 'screen.js'), 'utf8').replace(/^import .*$/m, '');
  writeFileSync(join(root, 'screen.mjs'), src);
  const { findPhrase, findPhrases } = await import(pathToFileURL(join(root, 'screen.mjs')).href);
  const [one] = findPhrase(read, 'runs locally');
  assert.ok(Math.abs(one.x * 1200 - 200) < 30 && one.y * 600 > 180 && one.y * 600 < 240, JSON.stringify(one));
  assert.equal(findPhrase(read, 'coding agent that runs').length, 2);
  const twice = { lines: [{ text: 'Limits', y: 0.1, h: 0.02, words: [{ text: 'Limits', x: 0.1, w: 0.1 }] }, { text: 'Limits', y: 0.3, h: 0.06, words: [{ text: 'Limits', x: 0.1, w: 0.3 }] }] };
  assert.deepEqual(findPhrases(twice, 'limits').map(([b]) => b.h), [0.02, 0.06]);
  assert.deepEqual(findPhrases(twice, 'nothing'), []);
  assert.throws(() => findPhrase(read, 'runs in the cloud'), /Nearest to it, to be copied as they stand: "that runs locally on your Mac"/);
  assert.throws(() => findPhrase(read, 'xyz'), /It reads: An open source/);
});
