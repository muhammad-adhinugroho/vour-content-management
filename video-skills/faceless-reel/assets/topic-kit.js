// Topic kit for faceless reels: the same acting 3D models as Vour Adaptive (topic3d.js: habits checklist, brain,
// AI neural net, robot, chat, coin, wallet, blockchain blocks, candlestick chart, keyboard with legends that types,
// laptop, code window, cloud, shield, rocket, plug...) dressed in the reel's preset palette, plus frame slots so a
// model never leaves the top or bottom of the frame empty.
//
//   import { topic, paletteMaterials, SLOTS, place } from "./topic-kit.js";
//   const kb = topic("keyboard", { palette: "cyber-purple", word: "opencode" });
//   scene.add(kb); place(kb, "lower");
//   // in renderAt(t): kb.visible = t >= on && t < off; kb.userData.anim(t - on, off - on);
//
// Models act out what they are: keys press in the order of `word`, ticks land, coins spin, candles grow.
import * as THREE from "three";
import { topicIds, topicModel } from "./topic3d.js";

export { topicIds };

/** Preset palettes (assets/presets.css modes). accent: the brand colour; deep/light: its dark and pale ends. */
export const PALETTES = {
  "cyber-purple": { accent: "#8b5cf6", deep: "#3b1a7a", light: "#ede9fe", legend: "#1e0b4b", dark: true },
  amethyst: { accent: "#7c3aed", deep: "#4c1d95", light: "#f3ecff", legend: "#2e1065", dark: false },
  clean: { accent: "#6d28d9", deep: "#2e1065", light: "#f4f2fb", legend: "#1c1530", dark: false },
  cobalt: { accent: "#2563eb", deep: "#1e3a8a", light: "#e8efff", legend: "#0b1b4d", dark: false },
  eclipse: { accent: "#dc2626", deep: "#5f0d0d", light: "#fdecec", legend: "#3b0909", dark: true },
  cortex: { accent: "#22c55e", deep: "#14532d", light: "#e9fbef", legend: "#062512", dark: true },
  graphite: { accent: "#9ca3af", deep: "#27272a", light: "#f4f4f5", legend: "#18181b", dark: false },
  shadow: { accent: "#6d28d9", deep: "#2e1065", light: "#f4f2fb", legend: "#1c1530", dark: false },
  popout: { accent: "#f97316", deep: "#7c2d12", light: "#fff3e8", legend: "#431407", dark: true },
};

/**
 * Premium materials in the palette: polished chrome, an accent metal (like the reference purple padlock: metalness
 * 0.82, roughness 0.24), a glossy deep accent, a pale tinted clearcoat (keys, paper) and near-black glass.
 * Never plain white on a dark stage: the pale material is always tinted toward the accent.
 */
export function paletteMaterials(palette = "cyber-purple") {
  const p = PALETTES[palette] ?? PALETTES["cyber-purple"];
  const accent = new THREE.Color(p.accent);
  const pale = new THREE.Color(p.light).lerp(accent, p.dark ? 0.18 : 0.06);
  return {
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xe9e6f2, metalness: 1, roughness: 0.14, envMapIntensity: 1.4 }),
    satin: new THREE.MeshPhysicalMaterial({ color: accent, metalness: 0.82, roughness: 0.24, envMapIntensity: 1.45, clearcoat: 0.4 }),
    graphite: new THREE.MeshPhysicalMaterial({ color: new THREE.Color(p.deep), metalness: 0.55, roughness: 0.28, clearcoat: 0.8 }),
    white: new THREE.MeshPhysicalMaterial({ color: pale, roughness: 0.32, clearcoat: 0.7, envMapIntensity: 1.2 }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x0d0b14, metalness: 0.3, roughness: 0.22, clearcoat: 1 }),
    acc: new THREE.MeshPhysicalMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.35, roughness: 0.3 }),
  };
}

/**
 * A topic model in the palette. opts: {palette, word (letters the keyboard types), font (canvas font family), scale}.
 * Returns a group with userData.anim(age, len); call it every frame with the seconds since the model's beat began.
 */
export function topic(id, { palette = "cyber-purple", word, font = "Obviously, sans-serif", scale = 1 } = {}) {
  const p = PALETTES[palette] ?? PALETTES["cyber-purple"];
  const inner = topicModel(id, paletteMaterials(palette), { font, ink: p.legend, word });
  const outer = new THREE.Group();
  outer.add(inner);
  outer.scale.setScalar(scale * 0.42);
  outer.userData.anim = (age, len) => inner.userData.anim(age, len);
  outer.userData.topic = id;
  return outer;
}

/**
 * Frame slots in world units for the kit's default camera (createStage cameraZ 6.2, ~508 px per unit at z = 0).
 * centre: the subject alone; lower: under a headline block (headline 260-760 px); upper: above a card or list.
 * Every slot keeps the model inside the 9:16 safe band (y 288-1500 px).
 */
export const SLOTS = {
  centre: { x: 0, y: 0, size: 1 },
  lower: { x: 0, y: (960 - 1180) / 506, size: 0.9 },
  upper: { x: 0, y: (960 - 640) / 506, size: 0.8 },
};

/** Puts a topic model in a slot (scales it by the slot's size). */
export function place(model, slot = "centre") {
  const s = SLOTS[slot] ?? SLOTS.centre;
  model.position.set(s.x, s.y, 0);
  model.scale.multiplyScalar(s.size);
  return model;
}
