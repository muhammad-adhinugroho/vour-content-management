// Lightbox recordings: work/shots.json -> work/shots/<name>.mp4, each cut to the seconds it plays. node shots.mjs <video dir>
//   {"demo": {"src": "assets/media/recording.mov", "from": 12.0, "s": 21.4, "e": 26.0, "speed": 1.5}}
//   src: the user's file · from: where it starts in that file · s, e: when it is on screen in the edit · speed: 1 by default
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const dir = path.resolve(process.argv[2]), Wk = path.join(dir, 'work'), out = path.join(Wk, 'shots'), list = path.join(Wk, 'shots.json');
if (!fs.existsSync(list)) { console.log('no work/shots.json: no recordings'); process.exit(0); }
const FF = process.env.LB_FFMPEG || 'ffmpeg', FP = process.env.LB_FFPROBE || 'ffprobe'; fs.mkdirSync(out, { recursive: true });
const die = (m) => { console.error('shots:', m); process.exit(1); };
for (const [name, o] of Object.entries(JSON.parse(fs.readFileSync(list, 'utf8')))) {
  if (!/^[\w-]+$/.test(name)) die(`"${name}": use letters, numbers and - for a name`);
  const src = path.resolve(dir, o.src), from = +(o.from ?? 0), speed = +(o.speed ?? 1), len = o.e - o.s;
  if (!fs.existsSync(src)) die(`${name}: no file ${src}`); if (!(len > 0)) die(`${name}: e must be after s`);
  const p = JSON.parse(spawnSync(FP, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', src], { encoding: 'utf8' }).stdout || '{}');
  if (!p.streams?.[0]) die(`${name}: ${o.src} has no picture`);
  if (from + len * speed > +p.format.duration + 0.05) die(`${name}: needs ${from.toFixed(2)}-${(from + len * speed).toFixed(2)} s, the recording is ${(+p.format.duration).toFixed(2)} s long`);
  const r = spawnSync(FF, ['-v', 'error', '-y', '-ss', String(from), '-i', src, '-an', '-t', String(len), '-vf', `setpts=(PTS-STARTPTS)/${speed},fps=30,scale='min(1920,iw)':-2`, '-c:v', 'libx264', '-crf', '14', '-g', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, name + '.mp4')], { stdio: 'inherit' });
  if (r.status !== 0) die(`${name}: ffmpeg failed`);
  console.log(`${name}: ${len.toFixed(2)} s from ${o.src}`);
}
