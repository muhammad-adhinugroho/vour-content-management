// Frame statistics from a rendered MP4 via FFmpeg: uniform-frame runs and hard cuts.
// Decodes 90x160 gray rawvideo at the source frame rate.

import { spawn, execFile } from 'node:child_process';
import { existsSync } from 'node:fs';

const W = 90;
const H = 160;
const FRAME = W * H;
const BINS = 32;
const UNIFORM_STD = 2.0;
const HIST_JUMP = 0.35;
const DIFF_JUMP = 18;

const tool = (name) => (existsSync(`/opt/homebrew/bin/${name}`) ? `/opt/homebrew/bin/${name}` : name);

function probe(file) {
  return new Promise((resolve, reject) => {
    execFile(tool('ffprobe'), [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=avg_frame_rate,r_frame_rate:format=duration',
      '-of', 'json', file,
    ], (err, stdout) => {
      if (err) return reject(err);
      const j = JSON.parse(stdout);
      const rate = j.streams?.[0]?.avg_frame_rate;
      const [n, d] = String(rate && rate !== '0/0' ? rate : j.streams?.[0]?.r_frame_rate).split('/').map(Number);
      resolve({ fps: n / (d || 1), duration: Number(j.format?.duration) });
    });
  });
}

function stats(frame) {
  const hist = new Float64Array(BINS);
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < FRAME; i++) {
    const v = frame[i];
    sum += v;
    sumSq += v * v;
    hist[v >> 3]++;
  }
  const mean = sum / FRAME;
  const std = Math.sqrt(Math.max(sumSq / FRAME - mean * mean, 0));
  for (let i = 0; i < BINS; i++) hist[i] /= FRAME;
  return { std, hist };
}

/** @param {string} file */
export async function measureVideo(file) {
  const { fps, duration } = await probe(file);
  const frames = [];
  await new Promise((resolve, reject) => {
    const ff = spawn(tool('ffmpeg'), [
      '-v', 'error', '-i', file, '-an',
      '-vf', `scale=${W}:${H}:flags=area,format=gray`,
      '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    let pending = Buffer.alloc(0);
    let prev = null;
    let stderr = '';
    ff.stderr.on('data', (d) => { stderr += d; });
    ff.stdout.on('data', (chunk) => {
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length >= FRAME) {
        const frame = pending.subarray(0, FRAME);
        pending = pending.subarray(FRAME);
        const { std, hist } = stats(frame);
        let diff = 0;
        let histDist = 0;
        if (prev) {
          for (let i = 0; i < FRAME; i++) diff += Math.abs(frame[i] - prev.frame[i]);
          diff /= FRAME;
          for (let i = 0; i < BINS; i++) histDist += Math.abs(hist[i] - prev.hist[i]);
        }
        frames.push({ std, cut: prev !== null && histDist > HIST_JUMP && diff > DIFF_JUMP });
        prev = { frame: Buffer.from(frame), hist };
      }
    });
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${stderr}`))));
  });

  const round2 = (n) => Math.round(n * 100) / 100;
  const cuts = [];
  frames.forEach((f, i) => { if (f.cut) cuts.push(round2(i / fps)); });

  const uniformRuns = [];
  for (let i = 0; i < frames.length;) {
    if (frames[i].std >= UNIFORM_STD) { i++; continue; }
    let j = i;
    while (j + 1 < frames.length && frames[j + 1].std < UNIFORM_STD) j++;
    if (i > 0 && j < frames.length - 1) uniformRuns.push({ start: round2(i / fps), frames: j - i + 1 });
    i = j + 1;
  }
  return { duration, fps, uniformRuns, cuts };
}
