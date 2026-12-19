import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import {
  buildToolEnv,
  VOUR_EDITOR_ROOT,
  EDITS_DIR,
  resolveFfmpegBin,
  resolveFfprobeBin,
  resolvePythonBin,
  SFX_PACK_DIR,
} from "../paths";

const run = promisify(execFile);
export const AspectPresetSchema = z.enum(["9:16", "16:9", "1:1", "4:3", "custom"]);
export const FitModeSchema = z.enum(["fill", "fit"]);
export type AspectPreset = z.infer<typeof AspectPresetSchema>;
const sizes = {
  "9:16": { width: 1080, height: 1920 },
  "16:9": { width: 1920, height: 1080 },
  "1:1": { width: 1080, height: 1080 },
  "4:3": { width: 1440, height: 1080 },
};
export function clampEvenDimension(value: number) {
  return Math.min(3840, Math.max(240, Math.round(value / 2) * 2));
}
export function resolveAspectDimensions(preset: AspectPreset, width = 1080, height = 1920) {
  return preset === "custom"
    ? { width: clampEvenDimension(width), height: clampEvenDimension(height) }
    : { ...sizes[preset] };
}
export function computeWhatsAppDimensions(width: number, height: number, maxEdge = 1280) {
  const ratio = Math.min(1, maxEdge / Math.max(width, height));
  const scale = (v: number) => Math.max(2, Math.round((v * ratio) / 2) * 2);
  return { width: scale(width), height: scale(height) };
}

const seconds = z.number().min(0).max(86400);
const clip = z.object({
  id: z.string().min(1),
  source: z.string().regex(/\.(mp4|m4v|mov|webm|wav|mp3|aac|m4a|aiff?|flac|caf|ogg)$/i),
  sourceIn: seconds,
  sourceOut: seconds,
  timelineStart: seconds,
});
const audio = clip.extend({
  gain: z.number().min(0).max(100),
  muted: z.boolean().optional(),
  fadeIn: seconds.optional(),
  fadeOut: seconds.optional(),
  waveform: z.array(z.number()).optional(),
});
export const NLEStateSchema = z.object({
  aspectRatio: z
    .object({ preset: AspectPresetSchema, width: z.number(), height: z.number(), fitMode: FitModeSchema })
    .transform((a) => ({ ...a, ...resolveAspectDimensions(a.preset, a.width, a.height) })),
  videoClips: z.array(clip.refine((c) => c.sourceOut - c.sourceIn >= 0.099999)),
  voiceClips: z.array(audio.refine((c) => c.sourceOut > c.sourceIn)),
  musicClips: z.array(audio.refine((c) => c.sourceOut > c.sourceIn)),
  sfxClips: z.array(audio.refine((c) => c.sourceOut > c.sourceIn)),
  autoDuckMusic: z.boolean(),
  duckAmountDb: z.number().min(-100).max(0),
});
export type NLEState = z.infer<typeof NLEStateSchema>;
export type NLEVideoClip = z.infer<typeof clip>;
export type NLEAudioClip = z.infer<typeof audio>;
export type NLEMusicClip = NLEAudioClip;
export type NLESfxClip = NLEAudioClip;

// Check existing ancestors even for files which have yet to be rendered.
export function projectPath(root: string, rel: string): string {
  if (/[\\\0]/.test(rel) || rel.split("/").some((p) => !p || p === ".." || p === "."))
    throw Error("Invalid project path");
  const base = realpathSync(root);
  let file = base;
  for (const segment of rel.split("/")) {
    file = path.join(file, segment);
    if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) {
      const target = realpathSync(file);
      const name = path.basename(base);
      // The engine links the two imported Awareness edits to sibling masters.
      if (
        rel === "out/final.mp4" &&
        ["Graphite", "Lightbox"].includes(name) &&
        base === path.join(EDITS_DIR, "Comparisons", "Awareness-Duo", name) &&
        target === path.join(path.dirname(base), "exports", name + "-V2.mp4")
      )
        continue;
      if (!target.startsWith(base + path.sep)) throw Error("Media outside project");
    }
  }
  return file;
}

function media(root: string, source: string) {
  if (!source.startsWith("sfx/")) return projectPath(root, source);
  const name = source.slice(4);
  if (name !== path.basename(name) || !/[.](mp3|wav)$/i.test(name)) throw Error("Invalid SFX");
  return projectPath(SFX_PACK_DIR, name);
}

function parseState(root: string, input: unknown) {
  const state = NLEStateSchema.parse(input);
  for (const c of [...state.videoClips, ...state.voiceClips, ...state.musicClips, ...state.sfxClips])
    media(root, c.source);
  return state;
}

function writeJSON(root: string, rel: string, value: unknown) {
  const file = projectPath(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + randomUUID();
  writeFileSync(tmp, JSON.stringify(value, null, 2), { flag: "wx" });
  renameSync(tmp, file);
}
const sidecar = ".final-phase-lite/nle.json";
// Present while the timeline is still the automatic seed. It records what the seed was built from, so the
// timeline can follow the agent's later output (a render, a voice stem, SFX cues) until the user edits it.
const seedMarker = ".final-phase-lite/nle.seed";
const seedSources = ["out/final.mp4", "raw/take.mp4", "out/render.mp4", "work/cues.json", ...[
  "work/final_mix.wav", "work/mix.wav", "assets/media/vo.wav", "work/voice.wav", "assets/media/vo.mp3", "assets/media/vo.m4a",
]];

function seedInputs(root: string): string {
  return seedSources
    .map((f) => {
      const st = statSync(projectPath(root, f), { throwIfNoEntry: false });
      return st ? `${f}:${st.size}:${Math.round(st.mtimeMs)}` : "";
    })
    .filter(Boolean)
    .join("|");
}

/** True when the timeline is still the untouched automatic seed and what it was built from has changed. */
export function seedIsStale(root: string): boolean {
  const marker = projectPath(root, seedMarker);
  if (!existsSync(marker) || !existsSync(projectPath(root, sidecar))) return false;
  return readFileSync(marker, "utf8") !== seedInputs(root);
}

/** Drops the automatic seed (timeline and its derived copy of the render) so the next load builds a fresh one. */
export function discardSeed(root: string) {
  for (const f of [sidecar, seedMarker, ".final-phase-lite/original.mp4"]) rmSync(projectPath(root, f), { force: true });
}

/** A timeline the user saved is theirs: it is never re-seeded. */
export function saveNLEState(root: string, input: unknown) {
  const state = parseState(root, input);
  writeJSON(root, sidecar, state);
  rmSync(projectPath(root, seedMarker), { force: true });
  return state;
}

function saveSeed(root: string, state: NLEState) {
  const saved = saveNLEState(root, state);
  writeFileSync(projectPath(root, seedMarker), seedInputs(root));
  return saved;
}

function initialCues(root: string): NLESfxClip[] {
  const file = projectPath(root, "work/cues.json");
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, "utf8"));
  const list = Array.isArray(data) ? data : data.cues;
  if (!Array.isArray(list)) return [];
  return list.flatMap((c) => {
    if (typeof c?.file !== "string" || !/\.(mp3|wav)$/i.test(c.file)) return [];
    const source =
      !path.isAbsolute(c.file) && !c.file.split("/").includes("..") && existsSync(projectPath(root, c.file))
        ? c.file
        : "sfx/" + path.basename(c.file);
    return [
      {
        id: randomUUID(),
        source,
        timelineStart: Number(c.at ?? c.t ?? 0),
        sourceIn: 0,
        sourceOut: Number(c.max_dur ?? c.duration ?? 1),
        gain: Number(c.gain ?? 1),
        muted: false,
      },
    ];
  });
}

const stems = [
  "work/final_mix.wav",
  "work/mix.wav",
  "assets/media/vo.wav",
  "work/voice.wav",
  "assets/media/vo.mp3",
  "assets/media/vo.m4a",
];
export function primaryStem(root: string) {
  return stems.find((f) => existsSync(projectPath(root, f)));
}

export function loadOrInitNLEState(
  root: string,
  fallback: { duration: number; width: number; height: number; source?: string; hasAudio?: boolean },
): NLEState {
  const file = projectPath(root, sidecar);
  if (existsSync(file)) return parseState(root, JSON.parse(readFileSync(file, "utf8")));
  const { width, height, duration } = fallback;
  const preset =
    AspectPresetSchema.options.find(
      (p) => p !== "custom" && Math.abs(sizes[p].width / sizes[p].height - width / height) < 0.001,
    ) ?? "custom";
  let video =
    fallback.source ??
    ["out/final.mp4", "raw/take.mp4", "out/render.mp4"].find((f) => existsSync(projectPath(root, f)));
  // Never use a previous (already trimmed) export as the next export's input.
  if (video && ["out/final.mp4", "out/final-wa.mp4"].includes(video)) {
    const original = ".final-phase-lite/original.mp4";
    const dest = projectPath(root, original);
    mkdirSync(path.dirname(dest), { recursive: true });
    if (!existsSync(dest))
      copyFileSync(projectPath(root, video), dest, constants.COPYFILE_FICLONE | constants.COPYFILE_EXCL);
    video = original;
  }
  const stem = primaryStem(root);
  const voice = stem ?? (fallback.hasAudio === false ? undefined : video);
  const segment = { sourceIn: 0, sourceOut: Math.max(0.1, duration), timelineStart: 0 };
  const state: NLEState = {
    aspectRatio: { preset, ...resolveAspectDimensions(preset, width, height), fitMode: "fill" },
    videoClips: video ? [{ id: randomUUID(), source: video, ...segment }] : [],
    voiceClips: voice ? [{ id: randomUUID(), source: voice, ...segment, gain: 1, muted: false }] : [],
    musicClips: [],
    sfxClips: stem && !stem.endsWith("mix.wav") ? initialCues(root) : [],
    autoDuckMusic: true,
    duckAmountDb: -12,
  };
  return duration > 0 ? saveSeed(root, state) : state;
}

export async function audioInfo(file: string) {
  const { stdout } = await run(resolveFfprobeBin(), [
    "-v",
    "error",
    "-protocol_whitelist",
    "file",
    "-select_streams",
    "a:0",
    "-show_entries",
    "stream=index:format=duration",
    "-of",
    "json",
    file,
  ]);
  const info = JSON.parse(stdout);
  return info.streams?.length ? Number(info.format?.duration) || 0 : 0;
}

export async function importAudio(root: string, kind: string, file: File) {
  const ext = path.extname(file.name).toLowerCase();
  if (!/^\.(wav|mp3|aac|m4a|aiff?|caf|flac|ogg|mp4|mov)$/.test(ext) || !["voice", "music"].includes(kind))
    throw Error("Invalid audio type");
  const relPath = "work/audio/" + kind + "-" + randomUUID() + ext;
  const dest = projectPath(root, relPath);
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.from(await file.arrayBuffer()), { flag: "wx" });
  try {
    const duration = await audioInfo(dest);
    if (!(duration > 0)) throw Error("Audio track missing");
    const { stdout } = await run(
      resolveFfmpegBin(),
      [
        "-v",
        "error",
        "-protocol_whitelist",
        "file",
        "-i",
        dest,
        "-map",
        "0:a:0",
        "-ac",
        "1",
        "-ar",
        "2000",
        "-f",
        "s16le",
        "-",
      ],
      { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 },
    );
    const waveform = Array<number>(120).fill(0);
    for (let i = 0; i < stdout.length; i += 2) {
      const bar = Math.floor((i * 120) / stdout.length);
      waveform[bar] = Math.max(waveform[bar], Math.abs(stdout.readInt16LE(i)) / 32768);
    }
    return { relPath, duration, waveform };
  } catch (error) {
    rmSync(dest, { force: true });
    throw error;
  }
}

const lengthOf = (c: NLEVideoClip) => c.sourceOut - c.sourceIn;
const endOf = (c: NLEVideoClip) => c.timelineStart + lengthOf(c);
const audible = (c: NLEAudioClip) => !c.muted && c.gain > 0;

// Share each input across its split segments. Explicit maps keep embedded
// dialogue out of the mix unless selected as an audio clip.
function audioGraph(root: string, nle: NLEState, duration = Math.max(0, ...nle.videoClips.map(endOf))) {
  const inputs: string[] = [];
  const filters: string[] = [];
  const input = (file: string) => {
    if (!inputs.includes(file)) inputs.push(file);
    return inputs.indexOf(file);
  };
  const voices = nle.voiceClips.filter(audible);
  const labels: string[] = [];
  function add(c: NLEAudioClip, music = false) {
    if (!audible(c)) return;
    const id = input(media(root, c.source));
    let chain = `[${id}:a:0]atrim=start=${c.sourceIn}:end=${c.sourceOut},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=${c.gain}`;
    if (c.fadeIn) chain += `,afade=t=in:d=${c.fadeIn}`;
    if (c.fadeOut)
      chain += `,afade=t=out:st=${Math.max(0, lengthOf(c) - c.fadeOut)}:d=${Math.min(c.fadeOut, lengthOf(c))}`;
    chain += `,adelay=${Math.round(c.timelineStart * 1000)}:all=1`;
    if (music && nle.autoDuckMusic && voices.length) {
      // Match the native 45 ms attack / 120 ms release. Overlapping
      // voice clips share one attenuation envelope.
      const activity = voices
        .map((v) => `clip(min(1+(t-${v.timelineStart})/0.045,1+(${endOf(v)}-t)/0.12),0,1)`)
        .reduce((left, right) => `max(${left},${right})`);
      chain += `,volume='1-(${activity})*${1 - 10 ** (nle.duckAmountDb / 20)}':eval=frame`;
    }
    const label = `[a${labels.length}]`;
    labels.push(label);
    filters.push(chain + label);
  }
  voices.forEach((c) => add(c));
  nle.musicClips.forEach((c) => add(c, true));
  nle.sfxClips.forEach((c) => add(c));
  filters.push(
    labels.length
      ? labels.join("") +
          `amix=inputs=${labels.length}:normalize=0,asetpts=N/SR/TB,apad=whole_dur=${duration},atrim=duration=${duration}[audio]`
      : `anullsrc=r=48000:cl=stereo:d=${duration}[audio]`,
  );
  const args = () => [
    "-v",
    "error",
    "-nostdin",
    ...inputs.flatMap((f) => ["-protocol_whitelist", "file", "-i", f]),
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[audio]",
  ];
  return { input, filters, args };
}

export async function transcribe(root: string, state: NLEState) {
  const voiceClips = state.voiceClips.length ? state.voiceClips : state.videoClips.map((c) => ({ ...c, gain: 1 }));
  if (!voiceClips.some(audible)) throw Error("No active voice");
  const duration = Math.max(...voiceClips.map(endOf));
  const graph = audioGraph(root, { ...state, voiceClips, musicClips: [], sfxClips: [] }, duration);
  const work = projectPath(root, "work");
  mkdirSync(work, { recursive: true });
  const temp = mkdtempSync(path.join(work, ".transcribe-"));
  try {
    const src = path.join(temp, "voice.wav");
    await run(resolveFfmpegBin(), [...graph.args(), "-t", String(duration), "-ar", "16000", "-ac", "1", src]);
    await run(resolvePythonBin(), [path.join(VOUR_EDITOR_ROOT, "scripts/transcribe.py"), temp, "--src", src], {
      env: buildToolEnv(),
    });
    const words = JSON.parse(readFileSync(path.join(temp, "work/tx/words.json"), "utf8"));
    if (!Array.isArray(words) || !words.length) throw Error("No speech detected");
    writeJSON(root, "work/words.json", { words, timebase: "timeline" });
    return words.length;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export async function renderNLEMasterAndWhatsApp(opts: {
  projectDir: string;
  sourceVideoPath: string;
  nle: NLEState;
  outFinalPath: string;
  outWaPath: string;
  composition?: boolean;
}) {
  const { projectDir: root, sourceVideoPath, outFinalPath, outWaPath } = opts;
  const nle = parseState(root, opts.nle);
  const { width, height, fitMode } = nle.aspectRatio;
  const { width: waWidth, height: waHeight } = computeWhatsAppDimensions(width, height);
  const graph = audioGraph(root, nle);
  const { filters, input } = graph;
  const labels: string[] = [];
  const fit = fitMode === "fit";
  const scale = `scale=${width}:${height}:force_original_aspect_ratio=${fit ? "decrease" : "increase"}:force_divisible_by=2`;
  const frame = fit ? `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2` : `crop=${width}:${height}`;
  let time = 0;
  function addVideo(filter: string) {
    const label = `[v${labels.length}]`;
    filters.push(filter + ",setsar=1,format=yuv420p" + label);
    labels.push(label);
  }
  for (const c of [...nle.videoClips].sort((a, b) => a.timelineStart - b.timelineStart)) {
    const gap = c.timelineStart - time;
    if (gap < -0.001) throw Error("Video clips overlap");
    if (gap > 0.001) addVideo(`color=s=${width}x${height}:r=30:d=${gap}`);
    const id = input(opts.composition ? sourceVideoPath : media(root, c.source));
    addVideo(`[${id}:v:0]trim=start=${c.sourceIn}:end=${c.sourceOut},setpts=PTS-STARTPTS,fps=30,${scale},${frame}`);
    time = endOf(c);
  }
  if (!labels.length) throw Error("No video clips to export");
  filters.push(labels.join("") + `concat=n=${labels.length}:v=1:a=0[video]`);
  const dir = projectPath(root, "out");
  mkdirSync(dir, { recursive: true });
  const temp = mkdtempSync(path.join(dir, ".export-"));
  try {
    const master = path.join(temp, "master.mp4"),
      wa = path.join(temp, "wa.mp4");
    const codec = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac"];
    await run(resolveFfmpegBin(), [
      ...graph.args(),
      "-map",
      "[video]",
      "-t",
      String(time),
      ...codec,
      "-crf",
      "18",
      "-b:a",
      "192k",
      master,
    ]);
    await run(resolveFfmpegBin(), [
      "-v",
      "error",
      "-i",
      master,
      "-vf",
      `scale=${waWidth}:${waHeight},setsar=1`,
      ...codec,
      "-profile:v",
      "main",
      "-level",
      "4.0",
      "-crf",
      "23",
      "-maxrate",
      "2800k",
      "-bufsize",
      "5600k",
      "-ar",
      "44100",
      "-b:a",
      "128k",
      wa,
    ]);
    renameSync(master, outFinalPath);
    renameSync(wa, outWaPath);
    return {
      finalPath: path.relative(realpathSync(root), realpathSync(outFinalPath)),
      waPath: path.relative(realpathSync(root), realpathSync(outWaPath)),
      width,
      height,
      waWidth,
      waHeight,
    };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
