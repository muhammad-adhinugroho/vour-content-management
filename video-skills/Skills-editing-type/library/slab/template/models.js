// The objects of this style as real 3D models. Each is built from the material the thing is made of and has parts that move: a lid opens, a bow locks, a flame burns.
//   MODELS[name](g) builds it into the group g, any size and place, y up, facing +z, and returns
//     rest: how it stands [x, y, z in radians]   sway: how far it turns to and fro   spin: how far it is turned away when it comes in
//     move(t, a, e): sets every moving part. t: seconds the scene runs; a: seconds since the word was said, negative before; e: seconds since the thing came in.
// Every move is worked out from t, a and e alone, so any frame can be drawn on its own.
import { C, F, M, PI, TAU, THREE, back, ball, box, capsule, clamp, code, decal, drawn, ease, flick, group, grown, halo, lathe, mix, out, rand, rect, ring, rod, screen, screw, slab, soft, torus, tube, wheel } from './shapes.js';
import { CLAWD } from './models-clawd.js';
import { DESK } from './models-desk.js';
import { LIFE } from './models-life.js';
import { TECH } from './models-tech.js';

export const MODELS = {
  ...DESK, ...TECH, ...LIFE, ...CLAWD,

  padlock(g) {
    const brass = M.brushed('#f0b340', 0.42), body = group(g);
    slab(body, brass, soft([[-0.78, -0.62], [0.78, -0.62], [0.78, 0.6], [-0.78, 0.6]], 0.2), 0.6, 0.07);
    slab(body, M.brass('#b97a1f', 0.35), soft([[-0.64, -0.5], [0.64, -0.5], [0.64, 0.48], [-0.64, 0.48]], 0.15), 0.63, 0.03);
    slab(body, M.brushed('#eab552', 0.38), soft([[-0.6, -0.46], [0.6, -0.46], [0.6, 0.44], [-0.6, 0.44]], 0.13), 0.66, 0.03);
    rod(body, M.steel('#e9ebee', 0.18), 0.23, 0.25, 0.08, [0, 0.02, 0.34], [PI / 2, 0, 0]);
    const plug = group(body, [0, 0.02, 0.385]); rod(plug, M.brass('#c78a2c', 0.3), 0.17, 0.17, 0.03, [0, 0, 0], [PI / 2, 0, 0]);
    slab(plug, M.black(), (() => { const s = new THREE.Shape(); s.absarc(0, 0.035, 0.062, -0.9, PI + 0.9, false); s.lineTo(-0.055, -0.115); s.lineTo(0.055, -0.115); s.closePath(); return s; })(), 0.012, 0, [0, 0, 0.018]);
    for (const [x, y] of [[-0.48, 0.32], [0.48, 0.32], [-0.48, -0.34], [0.48, -0.34]]) screw(body, x, y, 0.335, 0.05, M.brass('#a56b17', 0.35));
    const bow = group(g, [-0.44, 0.55, 0]), arc = Array.from({ length: 15 }, (_, i) => { const a = PI - (i / 14) * PI; return [0.44 + 0.44 * Math.cos(a), 0.42 + 0.44 * Math.sin(a), 0]; });
    tube(bow, M.steel('#dfe3e8', 0.16), [[0, -0.5, 0], [0, 0, 0], ...arc, [0.88, 0, 0], [0.88, -0.12, 0]], 0.115, { n: 160 });
    for (const x of [-0.44, 0.44]) torus(body, M.brass('#a56b17'), 0.135, 0.03, [x, 0.6, 0], [PI / 2, 0, 0]);
    // open until the word, then it falls shut and the key turns
    return { rest: [0.14, -0.42, 0], move(t, a) { const shut = a < 0 ? 0 : back(a, 0.22, 2.4); bow.position.y = 0.55 + 0.3 * (1 - shut); bow.rotation.y = -0.75 * (1 - clamp(shut)); plug.rotation.z = -PI / 2 * ease(a - 0.1, 0.2) * (1 - ease(a - 0.55, 0.3)); body.position.y = -0.05 * ring(a - 0.16, 34, 11); } };
  },

  gear(g) {
    const one = group(g, [-0.28, 0.2, 0]), two = group(g, [0.93, -0.72, -0.02]), steel = M.steel('#c4cad3', 0.3);
    slab(one, M.anodised(C.orange, 0.34), wheel(12, 1.08, 0.86, 0.3), 0.36, 0.045); torus(one, M.anodised('#b4480a', 0.4), 0.62, 0.028, [0, 0, 0.18]); torus(one, steel, 0.33, 0.055, [0, 0, 0.17]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; rod(one, M.rubber('#1a1d24'), 0.1, 0.1, 0.375, [Math.cos(a) * 0.62 * 0.97, Math.sin(a) * 0.62 * 0.97, 0], [PI / 2, 0, 0], 32); }
    slab(two, M.brushed('#aeb6c2', 0.4), wheel(7, 0.66, 0.44, 0.15), 0.32, 0.04); torus(two, M.brass(), 0.19, 0.045, [0, 0, 0.15]);
    rod(g, M.steel('#8d95a2', 0.3), 0.27, 0.27, 0.5, [-0.28, 0.2, 0], [PI / 2, 0, 0]); rod(g, M.steel('#8d95a2', 0.3), 0.12, 0.12, 0.46, [0.93, -0.72, 0], [PI / 2, 0, 0]);
    return { rest: [0.2, -0.5, 0], sway: 0.16, move(t, a) { const r = t * 0.9 + (a > 0 ? 1.8 * out(a, 1.4) : 0); one.rotation.z = -r; two.rotation.z = r * (12 / 7) + 0.18; } };
  },

  laptop(g) {
    const alu = M.brushed('#c7ccd4', 0.46), base = group(g, [0, -0.62, 0]);
    box(base, alu, [2.5, 0.11, 1.7], 0.05, [0, 0, 0]); box(base, M.rubber('#2a2e38'), [2.1, 0.02, 0.78], 0.01, [0, 0.052, -0.2]);
    const keys = new THREE.InstancedMesh(box(group(new THREE.Group()), M.plastic('#15171e', 0.6), [0.13, 0.03, 0.12], 0.016).geometry, M.plastic('#171a22', 0.55), 65), at = new THREE.Matrix4(); keys.castShadow = false; base.add(keys);
    slab(base, M.anodised('#b3bac5', 0.3), rect(0.82, 0.5, 0.05), 0.012, 0.004, [0, 0.056, 0.53], [-PI / 2, 0, 0]);
    const lid = group(base, [0, 0.05, -0.83]); box(lid, alu, [2.5, 1.62, 0.07], 0.035, [0, 0.81, -0.03]); slab(lid, M.black(), rect(2.42, 1.54, 0.06), 0.014, 0.004, [0, 0.81, 0.007]);
    const face = screen(lid, 2.28, 1.4, 720, (c, w, h) => code(c, w, h, 6), [0, 0.81, 0.016]); rod(base, M.steel('#7d8592'), 0.035, 0.035, 2.0, [0, 0.055, -0.83], [0, 0, PI / 2]);
    // it opens as it comes in, and somebody is typing
    return { rest: [0.3, -0.5, 0], sway: 0.14, spin: -0.5, move(t, a, e) {
      lid.rotation.x = mix(PI / 2 - 0.02, -0.3, back(e - 0.05, 0.6, 0.9)); face.material.color.setScalar(clamp((e - 0.3) * 4)); face.userData.draw((c, w, h) => code(c, w, h, 3 + 2.6 * Math.max(0, t) + (a > 0 ? 3 * out(a, 0.8) : 0)));
      const k = Math.floor(t * 13), hit = [Math.floor(rand(k + 1)() * 65), Math.floor(rand(k + 91)() * 65)]; for (let i = 0; i < 65; i++) keys.setMatrixAt(i, at.makeTranslation(-0.96 + (i % 13) * 0.16, 0.074 - (hit.includes(i) ? 0.02 : 0), -0.5 + Math.floor(i / 13) * 0.15)); keys.instanceMatrix.needsUpdate = true;
    } };
  },

  robot(g) {
    const shell = M.ceramic('#f3f4f6'), dark = M.anodised('#2a3040', 0.35), blue = M.lacquer(C.blue, 0.3), head = group(g, [0, 0.5, 0]), body = group(g, [0, -0.62, 0]);
    grown(head, shell, (x, y, z) => F.cut(F.join(F.egg(x, y, z, [0, 0.02, 0], [0.98, 0.72, 0.78]), F.brick(x, y, z, [0, 0, 0], [0.8, 0.54, 0.6], 0.34), 0.22), F.brick(x, y, z, [0, -0.02, 0.86], [0.76, 0.46, 0.34], 0.36), 0.06), [-1.15, -0.95, -0.95], [1.15, 0.95, 0.95], 80);
    grown(head, M.black('#07090f'), (x, y, z) => Math.max(F.egg(x, y, z, [0, 0.0, -0.02], [0.92, 0.66, 0.76]), F.brick(x, y, z, [0, -0.02, 0.6], [0.79, 0.49, 0.5], 0.36)), [-0.9, -0.62, 0.0], [0.9, 0.62, 0.95], 64);
    const face = screen(head, 1.24, 0.69, 512, () => {}, [0, -0.02, 0.785]); face.material.transparent = true; face.material.blending = THREE.AdditiveBlending;
    for (const s of [-1, 1]) { rod(head, blue, 0.27, 0.3, 0.2, [s * 0.97, 0, 0], [0, 0, PI / 2]); rod(head, M.steel('#d5d9df'), 0.16, 0.16, 0.23, [s * 1.0, 0, 0], [0, 0, PI / 2]); }
    const wire = group(head, [0, 0.66, 0]); rod(wire, dark, 0.13, 0.17, 0.1, [0, 0.02, 0]); rod(wire, M.steel(), 0.028, 0.028, 0.34, [0, 0.2, 0]); const tip = ball(wire, M.glow('#ff7a1a', 1.5), 0.1, [0, 0.42, 0]);
    rod(body, dark, 0.2, 0.26, 0.3, [0, 0.42, 0]);
    grown(body, shell, (x, y, z) => F.join(F.egg(x, y, z, [0, 0.05, 0], [0.62, 0.5, 0.46]), F.egg(x, y, z, [0, -0.28, 0], [0.5, 0.36, 0.4]), 0.3), [-0.8, -0.8, -0.7], [0.8, 0.7, 0.7], 54);
    torus(body, blue, 0.47, 0.05, [0, -0.27, 0], [PI / 2, 0, 0]).scale.set(1.02, 0.86, 1); rod(body, dark, 0.15, 0.15, 0.06, [0, 0.12, 0.45], [PI / 2 - 0.12, 0, 0]); const heart = rod(body, M.glow('#37d6ff', 1.4), 0.1, 0.1, 0.07, [0, 0.12, 0.455], [PI / 2 - 0.12, 0, 0]);
    const arms = [-1, 1].map((s) => { const arm = group(body, [s * 0.62, 0.2, 0]); ball(arm, dark, 0.15, [0, 0, 0]); capsule(arm, shell, 0.115, 0.26, [s * 0.05, -0.27, 0.02]); const hand = group(arm, [s * 0.07, -0.5, 0.05]); ball(hand, dark, 0.1, [0, 0, 0]); ball(hand, blue, 0.15, [0, -0.13, 0.03], [1, 1.05, 0.9]); return { arm, hand, s }; });
    const eyes = (t, happy, look) => (c, w, h) => { c.fillStyle = '#4fe3ff'; c.strokeStyle = '#4fe3ff'; c.shadowColor = '#17b6ff'; c.shadowBlur = 26; c.lineCap = 'round'; const wink = clamp(Math.abs(((t + 0.6) % 2.9) - 0.09) / 0.09), y = h * 0.44, x = w / 2 + look * 40; for (const s of [-1, 1]) if (happy > 0.5) { c.lineWidth = 27; c.beginPath(); c.arc(x + s * 118, y + 26, 44, PI * 1.12, PI * 1.88); c.stroke(); } else { const tall = 104 * Math.max(0.1, wink); c.beginPath(); c.roundRect(x + s * 118 - 33, y - tall / 2, 66, tall, 31); c.fill(); } c.lineWidth = 14; c.beginPath(); c.arc(x, h * 0.62, 34 + 12 * happy, PI * 0.18, PI * 0.82); c.stroke(); };
    // it looks about, blinks, breathes; on its word it nods, lifts both arms and is glad
    return { rest: [0.08, -0.36, 0], sway: 0.16, move(t, a, e, state) {
      const typing = state?.typing ?? 0, glad = a > 0 && a < 1.7 ? 1 : 0, up = a > 0 ? ease(a, 0.24) * (1 - ease(a - 1.1, 0.5)) : 0, look = (0.55 * Math.sin(t * 0.8) + 0.45 * Math.sin(t * 1.9 + 1)) * (1 - 0.6 * typing);
      head.rotation.set(0.05 * Math.sin(t * 1.7) + 0.2 * ring(a, 15, 3.6), 0.2 * look, 0.05 * Math.sin(t * 1.2 + 2)); head.position.y = 0.5 + 0.02 * Math.sin(t * 2.4) + 0.05 * up; wire.rotation.z = 0.16 * Math.sin(t * 5.2) * (0.4 + 0.6 * Math.exp(-e)) + 0.35 * ring(a, 20, 4); tip.material.emissiveIntensity = 1.1 + 0.8 * Math.max(0, Math.sin(t * 5)); heart.material.emissiveIntensity = 1 + 0.6 * Math.sin(t * 3.2);
      head.rotation.x += 0.13 * typing; for (const { arm, s } of arms) { arm.rotation.set(-0.12 + 0.1 * Math.sin(t * 2 + s) - 0.35 * up - typing * (0.75 + 0.2 * Math.max(0, Math.sin(t * 21 + (s > 0 ? PI : 0)))), 0, s * (0.2 * (1 - 1.6 * typing) + 0.06 * Math.sin(t * 1.7 + s) + 2.1 * up)); } face.userData.draw(eyes(t, glad, look));
    } };
  },

  magnifier(g) {
    const top = group(g, [-0.3, 0.42, 0]), low = group(g, [0.5, -0.5, 0], [0, 0, PI / 4]);
    lathe(top, M.steel('#dfe3e9', 0.14), [[0.74, -0.09], [0.86, -0.09], [0.89, 0], [0.86, 0.09], [0.74, 0.09], [0.72, 0], [0.74, -0.09]], [0, 0, 0], [PI / 2, 0, 0], 0.03, 120);
    const lens = ball(top, M.glass('#bfe2ff', 0.09), 0.735, [0, 0, 0], [1, 1, 0.14]); lens.castShadow = false; torus(top, M.brass('#c98f35'), 0.745, 0.022, [0, 0, 0.06]);
    rod(low, M.steel('#c8cdd5', 0.2), 0.085, 0.085, 0.2, [0, 0.36, 0]); lathe(low, M.brass('#d79c39', 0.22), [[0, 0.32], [0.13, 0.32], [0.155, 0.27], [0.13, 0.2], [0.15, 0.13], [0.12, 0.08], [0, 0.08]]);
    lathe(low, M.lacquer(C.violet, 0.3), [[0, 0.1], [0.115, 0.1], [0.135, -0.05], [0.18, -0.42], [0.165, -0.8], [0.1, -0.9], [0, -0.91]], [0, 0, 0], undefined, 0.1); lathe(low, M.brass('#d79c39', 0.22), [[0, -0.86], [0.12, -0.87], [0.12, -0.95], [0.05, -1.0], [0, -1.0]]);
    return { rest: [0.1, -0.35, 0], sway: 0.3, move(t, a) { g.position.set(0.05 * Math.sin(t * 1.3), 0.05 * Math.cos(t * 1.7), a > 0 ? 0.3 * Math.sin(PI * clamp(a / 0.6)) : 0); } };
  },

  rocket(g) {
    const ship = group(g), white = M.lacquer('#f4f5f7', 0.34), red = M.lacquer(C.red, 0.32);
    lathe(ship, white, [[0.3, -0.8], [0.4, -0.62], [0.52, -0.15], [0.52, 0.3], [0.4, 0.8]], [0, 0, 0], undefined, 0.3, 96); lathe(ship, red, [[0.405, 0.79], [0.3, 1.1], [0.15, 1.36], [0.05, 1.49], [0, 1.5]], [0, 0, 0], undefined, 0.12, 96);
    torus(ship, M.steel('#c9ced6', 0.2), 0.408, 0.022, [0, 0.79, 0], [PI / 2, 0, 0]); torus(ship, M.steel('#c9ced6', 0.2), 0.402, 0.03, [0, -0.62, 0], [PI / 2, 0, 0]); lathe(ship, M.lacquer(C.blue, 0.3), [[0.468, -0.42], [0.502, -0.27], [0.512, -0.27], [0.478, -0.42]], [0, 0, 0], undefined, 0.005, 96);
    const eye = group(ship, [0, 0.27, 0.5]); torus(eye, M.brass('#dca040', 0.2), 0.2, 0.055, [0, 0, 0]); ball(eye, M.lacquer('#2b9df4', 0.08), 0.19, [0, 0, -0.02], [1, 1, 0.42]); for (let i = 0; i < 8; i++) ball(eye, M.steel(), 0.018, [Math.cos((i / 8) * TAU) * 0.2, Math.sin((i / 8) * TAU) * 0.2, 0.05]);
    const fin = soft([[0.34, -0.12, 0.05], [0.72, -0.5, 0.14], [0.9, -1.12, 0.1], [0.62, -0.96, 0.08], [0.3, -0.72, 0.04]], 0.08); for (let i = 0; i < 4; i++) { const f = group(ship, [0, 0, 0], [0, (i / 4) * TAU + PI / 4, 0]); slab(f, red, fin.clone(), 0.1, 0.045); }
    lathe(ship, M.steel('#59606d', 0.32), [[0.18, -0.78], [0.24, -0.86], [0.33, -1.06], [0.3, -1.06], [0.2, -0.86]], [0, 0, 0], undefined, 0.02);
    const fire = group(ship, [0, -1.0, 0]), flames = [['#ff5a12', 0.27, 1.0], ['#ff9d1c', 0.2, 0.74], ['#ffe07a', 0.12, 0.46]].map(([c, r, l]) => { const m = lathe(fire, M.glow(c, 1.25), [[0, 0.06], [r * 0.8, 0.02], [r, -0.16 * l], [r * 0.62, -0.55 * l], [0.012, -l], [0, -l]], [0, 0, 0], undefined, 0.16, 40); m.userData.light = true; return m; });
    // the engine idles, lights on the word and pushes it up
    return { rest: [0.1, -0.2, -0.62], sway: 0.35, move(t, a) { const burn = a > 0 ? 0.55 + 0.6 * back(a, 0.3, 2) : 0.5; flames.forEach((f, i) => { const k = flick(t + i * 0.13, 1 + i * 0.2); f.scale.set(0.85 + 0.2 * k, burn * (0.75 + 0.42 * k), 0.85 + 0.2 * k); }); const go = a > 0 ? 0.26 * Math.sin(PI * clamp(a / 0.9)) ** 2 : 0; ship.position.set(0.012 * Math.sin(t * 61), go + 0.03 * Math.sin(t * 2.2), 0); ship.rotation.y = t * 0.5; } };
  },

  clock(g) {
    const rim = M.lacquer(C.blue, 0.24); lathe(g, rim, [[0.86, -0.14], [1.02, -0.12], [1.06, 0.02], [1.0, 0.15], [0.9, 0.16], [0.87, 0.08]], [0, 0, 0], [PI / 2, 0, 0], 0.05, 120); rod(g, rim, 0.98, 0.98, 0.08, [0, 0, -0.11], [PI / 2, 0, 0], 96); torus(g, M.steel('#e6e9ee', 0.12), 0.885, 0.028, [0, 0, 0.12]);
    rod(g, M.paper('#fbfaf7'), 0.9, 0.9, 0.04, [0, 0, 0], [PI / 2, 0, 0], 96); for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, big = i % 5 === 0, r = big ? 0.75 : 0.8; box(g, big ? M.plastic(C.ink) : M.plastic('#8b93a5'), [big ? 0.04 : 0.012, big ? 0.13 : 0.05, 0.02], 0.006, [Math.sin(a) * r, Math.cos(a) * r, 0.03], [0, 0, -a]); }
    const hand = (len, w, z, mat, tail = 0.14) => { const h = group(g, [0, 0, z]); slab(h, mat, soft([[-w, -tail], [w, -tail], [w * 0.55, len], [-w * 0.55, len]], 0.02), 0.022, 0.008); return h; }; const hour = hand(0.44, 0.04, 0.05, M.steel('#2b303c', 0.35)), min = hand(0.68, 0.03, 0.075, M.steel('#2b303c', 0.35)), sec = hand(0.74, 0.011, 0.1, M.lacquer(C.red), 0.22); rod(g, M.brass(), 0.055, 0.055, 0.05, [0, 0, 0.11], [PI / 2, 0, 0]);
    const glass = ball(g, M.glass('#eaf5ff', 0.1), 0.88, [0, 0, 0.1], [1, 1, 0.1]); glass.castShadow = false;
    return { rest: [0.08, -0.42, 0], sway: 0.24, move(t, a) { const s = Math.floor(t) + back((t % 1), 0.16, 2.4), run = (a > 0 ? 1.6 * ease(a, 1.3) : 0) + t * 0.05; sec.rotation.z = (-s * TAU) / 60 - run * 9; min.rotation.z = -1.1 - run * TAU; hour.rotation.z = 1.05 - (run * TAU) / 12; } };
  },

  bulb(g) {
    const glass = lathe(g, M.glass('#fff3cf', 0.24), [[0.27, -0.42], [0.3, -0.25], [0.5, 0.08], [0.68, 0.42], [0.62, 0.86], [0.32, 1.12], [0, 1.16]], [0, 0, 0], undefined, 0.35, 96); glass.castShadow = false;
    const glow = halo(g, '#ffc23a', 2.5, [0, 0.42, -0.4]); glow.userData.loose = true; const core = halo(g, '#fff0bf', 1.5, [0, 0.45, 0.1]);
    const wire = tube(g, M.glow('#ffb52e', 2.4), Array.from({ length: 33 }, (_, i) => { const u = i / 32; return [-0.24 + 0.48 * u, 0.45 + 0.09 * Math.sin(u * PI) + 0.05 * Math.cos(u * TAU * 5), 0.05 * Math.sin(u * TAU * 5)]; }), 0.018, { n: 200 }); wire.userData.light = true;
    for (const s of [-1, 1]) tube(g, M.steel('#a8afba'), [[s * 0.09, -0.36, 0], [s * 0.12, 0.0, 0], [s * 0.24, 0.45, 0]], 0.014, { n: 30 }); rod(g, M.glass('#e8f2ff', 0.35), 0.07, 0.12, 0.3, [0, -0.24, 0]);
    const brass = M.brass('#d6a044', 0.3); rod(g, brass, 0.29, 0.29, 0.12, [0, -0.46, 0]); for (let i = 0; i < 4; i++) torus(g, brass, 0.275, 0.05, [0, -0.56 - i * 0.095, 0], [PI / 2 + 0.05, 0, 0]); rod(g, brass, 0.26, 0.24, 0.4, [0, -0.7, 0]); lathe(g, M.rubber('#1b1d24'), [[0.25, -0.9], [0.16, -1.0], [0, -1.0]], [0, 0, 0], undefined, 0.03); rod(g, M.steel(), 0.08, 0.06, 0.06, [0, -1.02, 0]);
    // it warms up on its word with a flicker
    return { rest: [0.06, -0.3, 0.12], move(t, a) { const on = a < 0 ? 0.12 : a < 0.26 ? (Math.sin(a * 90) > 0 ? 0.9 : 0.3) : 1 + 0.12 * Math.exp(-(a - 0.26) * 3); wire.material.emissiveIntensity = 0.5 + 2.2 * on; glow.material.opacity = 0.95 * clamp(on); glow.scale.setScalar(2.45 + 0.12 * Math.sin(t * 3)); core.material.opacity = 0.95 * clamp(on); glass.material.opacity = 0.2 + 0.12 * on; } };
  },
};

/* ------------------------------------------------------------ parts of the acts (acts.js): they are told their state */

export const PARTS = {
  /** Keys that are pressed. state: {typing: 0 to 1} */
  keyboard(g) {
    box(g, M.brushed('#c9ced7', 0.42), [3.4, 0.16, 1.24], 0.07, [0, 0, 0]); box(g, M.anodised('#2b3142', 0.4), [3.26, 0.05, 1.1], 0.03, [0, 0.075, 0]); const rows = [13, 13, 12, 8], caps = []; let k = 0; rows.forEach((n, r) => { const wide = r === 3 ? [1, 1, 1, 5, 1, 1, 1, 1] : Array(n).fill(1), sum = wide.reduce((a, b) => a + b, 0), u = 3.14 / sum; let x = -1.57; wide.forEach((w) => { const tone = r === 0 && w === 1 && k % 13 === 0 ? C.red : r === 1 && x > 1.2 ? C.blue : r === 2 && x < -1.4 ? C.yellow : '#f3f4f7', p = group(g, [x + (w * u) / 2, 0.14, -0.39 + r * 0.26]); box(p, M.plastic(tone, 0.4), [w * u - 0.03, 0.12, 0.225], 0.035); caps.push({ p, i: k++ }); x += w * u; }); });
    return { fixed: true, rest: [0.72, 0, 0], state: { typing: 0 }, move(t, a, e, { typing }) { const n = Math.floor(t * 14), hits = [0, 1, 2].map((q) => Math.floor(rand(n + 11 * q + 3)() * caps.length)); caps.forEach(({ p, i }) => { p.position.y = 0.14 - (typing > 0.5 && hits.includes(i) ? 0.07 : 0); }); } };
  },

  /** The clock of the act clock. state: {hour, minute, second: turns in radians, p: share of the face that is over, done} */
  timer(g) {
    const rim = M.lacquer(C.blue, 0.22), done_ = new THREE.Color('#0f9a5d'), blue = new THREE.Color(C.blue); lathe(g, rim, [[0.86, -0.14], [1.02, -0.12], [1.07, 0.02], [1.0, 0.16], [0.91, 0.17], [0.88, 0.08]], [0, 0, 0], [PI / 2, 0, 0], 0.05, 140); rod(g, rim, 0.98, 0.98, 0.08, [0, 0, -0.11], [PI / 2, 0, 0], 96); torus(g, M.steel('#eceef2', 0.12), 0.895, 0.026, [0, 0, 0.13]); rod(g, M.paper('#fdfcfa'), 0.91, 0.91, 0.04, [0, 0, 0], [PI / 2, 0, 0], 96); const pie = decal(g, 1.66, 1.66, 512, () => {}, [0, 0, 0.024]);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU, big = i % 5 === 0, r = big ? 0.75 : 0.8; box(g, big ? M.plastic(C.ink) : M.plastic('#8b93a5'), [big ? 0.042 : 0.012, big ? 0.14 : 0.05, 0.025], 0.006, [Math.sin(a) * r, Math.cos(a) * r, 0.035], [0, 0, -a]); } const hand = (len, w, z, mat, tail = 0.15) => { const h = group(g, [0, 0, z]); slab(h, mat, soft([[-w, -tail], [w, -tail], [w * 0.55, len], [-w * 0.55, len]], 0.02), 0.03, 0.01); return h; }, dark = M.steel('#2b303c', 0.32), hour = hand(0.44, 0.045, 0.06, dark), minute = hand(0.68, 0.034, 0.09, dark), second = hand(0.74, 0.012, 0.12, M.lacquer(C.red), 0.22); rod(g, M.brass(), 0.06, 0.06, 0.06, [0, 0, 0.13], [PI / 2, 0, 0]);
    return { rest: [0.06, -0.3, 0], sway: 0.2, state: { hour: 1, minute: -1, second: 0, p: 0.4, done: 0 }, move(t, a, e, s) { hour.rotation.z = -s.hour; minute.rotation.z = -s.minute; second.rotation.z = -s.second; rim.color.copy(blue).lerp(done_, s.done); pie.userData.draw((c, w) => { c.fillStyle = s.done > 0.5 ? 'rgba(22,184,119,.3)' : 'rgba(46,139,255,.26)'; c.beginPath(); c.moveTo(w / 2, w / 2); c.arc(w / 2, w / 2, w * 0.46, -PI / 2, -PI / 2 + TAU * Math.min(0.9999, s.p)); c.fill(); }); } };
  },

  /** The scales of the act weigh, 2 wide between the pans. state: {lean: radians, right end down} */
  balance(g) {
    const brass = M.brass('#f3b63f', 0.22), pole = 1.86; lathe(g, M.wood('#8a4a20', '#3c1a08'), [[0, -pole - 0.02], [0.52, -pole - 0.02], [0.54, -pole + 0.08], [0.4, -pole + 0.16], [0, -pole + 0.16]], [0, 0, 0], undefined, 0.05); lathe(g, brass, [[0, -pole + 0.15], [0.2, -pole + 0.15], [0.15, -pole + 0.24], [0.065, -pole + 0.36], [0.055, -0.62], [0.085, -0.52], [0.05, -0.42], [0.045, -0.12], [0.085, 0.0], [0.05, 0.1], [0, 0.18]], [0, 0, 0], undefined, 0.05, 48); ball(g, brass, 0.075, [0, 0.24, 0]); const beam = group(g, [0, 0, 0.1]); tube(beam, brass, [[-1, 0, 0], [-0.6, 0.07, 0], [-0.2, 0.01, 0], [0, 0.03, 0], [0.2, 0.01, 0], [0.6, 0.07, 0], [1, 0, 0]], 0.04, { n: 90 }); rod(beam, M.steel(), 0.07, 0.07, 0.14, [0, 0.02, 0], [PI / 2, 0, 0]); slab(beam, M.lacquer(C.red), soft([[-0.028, 0], [0.028, 0], [0, -0.38]], 0.008), 0.02, 0.006, [0, 0, 0.09]);
    const pans = [-1, 1].map((s) => { const p = group(g); ball(p, brass, 0.055, [0, 0, 0]); for (const [x, z] of [[-0.42, 0.05], [0.42, 0.05], [0, -0.4]]) tube(p, M.steel('#b7bfcc', 0.28), [[0, -0.03, 0], [x, -1.12, z]], 0.011, { n: 3 }); lathe(p, M.lacquer(s < 0 ? C.blue : C.red, 0.26), [[0, -1.24], [0.24, -1.22], [0.42, -1.16], [0.47, -1.1], [0.44, -1.09], [0.38, -1.13], [0, -1.16]], [0, 0, 0], undefined, 0.025, 70); torus(p, brass, 0.46, 0.016, [0, -1.1, 0], [PI / 2, 0, 0]); return p; });
    return { fixed: true, rest: [0.1, 0, 0], state: { lean: 0 }, move(t, a, e, { lean }) { beam.rotation.z = -lean; pans.forEach((p, i) => { const s = i ? 1 : -1; p.position.set(s * Math.cos(lean), -s * Math.sin(lean), 0.1); p.rotation.z = 0.03 * Math.sin(t * 2.1 + i); }); } };
  },

  /** A belt that runs. state: {run: how far, in widths of the belt} */
  conveyor(g) {
    const steel = M.brushed('#c3cad5', 0.42), dark = M.anodised('#262c3a', 0.4), L = 4.5, belt = drawn(1024, 128, (c, w, h) => { c.fillStyle = '#1c2029'; c.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { c.fillStyle = i % 4 === 0 ? '#ffb81c' : '#39414f'; c.fillRect(i * 32, 0, i % 4 === 0 ? 9 : 5, h); } }); belt.wrapS = THREE.RepeatWrapping; box(g, dark, [L, 0.18, 0.96], 0.09, [0, -0.02, 0]); const top = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.18, 0.84), new THREE.MeshStandardMaterial({ map: belt, roughness: 0.8 })); top.rotation.x = -PI / 2; top.position.y = 0.075; g.add(top);
    for (const z of [-0.5, 0.5]) { box(g, steel, [L + 0.06, 0.24, 0.08], 0.035, [0, 0, z]); } for (let i = 0; i < 9; i++) screw(g, -2 + i * 0.5, 0, 0.545, 0.045, M.steel('#8d95a2')); const rolls = [-1, 1].map((s) => { const r = group(g, [s * (L / 2 - 0.02), -0.01, 0]); rod(r, M.steel('#d6dbe3', 0.2), 0.12, 0.12, 1.12, [0, 0, 0], [PI / 2, 0, 0]); for (const z of [-0.57, 0.57]) { rod(r, M.lacquer(C.orange), 0.15, 0.15, 0.05, [0, 0, z], [PI / 2, 0, 0]); box(r, M.black(), [0.2, 0.03, 0.06], 0.01, [0, 0, z]); } return r; });
    for (const s of [-1, 1]) box(g, dark, [0.14, 0.42, 0.7], 0.04, [s * 1.7, -0.3, 0]); return { fixed: true, rest: [0.42, 0, 0], state: { run: 0 }, move(t, a, e, { run }) { belt.offset.x = run; rolls.forEach((r) => { r.rotation.z = -run * 30; }); } };
  },

  /** What comes down on the belt. */
  press(g) { rod(g, M.steel('#dfe3e9', 0.14), 0.12, 0.12, 1.2, [0, 0.72, 0]); for (const y of [0.3, 0.42]) torus(g, M.brass(), 0.125, 0.03, [0, y, 0], [PI / 2, 0, 0]); lathe(g, M.lacquer(C.red, 0.26), [[0, 0.2], [0.4, 0.2], [0.72, 0.06], [0.72, -0.08], [0, -0.08]], [0, 0, 0], undefined, 0.05, 80); lathe(g, M.rubber('#23272f'), [[0, -0.08], [0.66, -0.08], [0.64, -0.17], [0, -0.17]], [0, 0, 0], undefined, 0.02, 70); return { fixed: true, rest: [0.24, 0, 0] }; },

  /** The rim and handle of the lens in the act scan; what it shows lies behind it on the page. The lens is 2 wide, its middle at the origin. */
  loupe(g) {
    lathe(g, M.steel('#e4e7ec', 0.13), [[0.99, -0.09], [1.12, -0.09], [1.16, 0], [1.12, 0.09], [0.99, 0.09], [0.97, 0], [0.99, -0.09]], [0, 0, 0], [PI / 2, 0, 0], 0.03, 130); torus(g, M.brass('#dc9f3a'), 1.0, 0.022, [0, 0, 0.07]); const h = group(g, [0, 0, 0], [0, 0, PI / 4]); rod(h, M.steel('#c8cdd5', 0.2), 0.1, 0.1, 0.24, [0, -1.24, 0]); lathe(h, M.brass('#e3a83e', 0.2), [[0, -1.3], [0.15, -1.3], [0.18, -1.36], [0.15, -1.44], [0.17, -1.5], [0.14, -1.56], [0, -1.56]]); lathe(h, M.lacquer(C.violet, 0.26), [[0, -1.54], [0.13, -1.54], [0.15, -1.7], [0.21, -2.12], [0.19, -2.5], [0.11, -2.6], [0, -2.61]], [0, 0, 0], undefined, 0.1); lathe(h, M.brass('#e3a83e', 0.2), [[0, -2.56], [0.13, -2.57], [0.13, -2.66], [0.05, -2.71], [0, -2.71]]);
    return { fixed: true, rest: [0, 0, 0], room: 0.04 };
  },

  /** A network of nodes that light up from the top down. state: {go: seconds, beat: 0 to 1.5} */
  net(g) {
    const rows = [3, 5, 6, 5, 3], hues = [C.blue, C.violet, C.red, C.orange, C.green], at = rows.map((n, k) => Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * 0.62, 1.5 - k * 0.75, 0.5 * Math.cos((i / n) * TAU + k * 1.7)])), wire = M.steel('#aeb8ca', 0.35), balls = at.map((row, k) => row.map((p) => { const m = M.lacquer(hues[k], 0.2); m.emissive.set(hues[k]); return ball(g, m, 0.145, p); })), links = [], R = rand(41);
    for (let k = 0; k < 4; k++) for (const a of at[k]) for (const b of at[k + 1]) if (Math.abs(a[0] - b[0]) < 1.0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = rod(g, wire, 0.011, 0.011, A.distanceTo(B), A.clone().add(B).multiplyScalar(0.5).toArray(), undefined, 6); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = false; links.push({ A, B, k, go: R() }); }
    const bits = links.filter((_, i) => i % 2 === 0).map((l) => { const m = ball(g, M.glow(hues[l.k], 1.5), 0.05, [0, 0, 0]); m.userData.light = true; return { m, l }; });
    return { rest: [0.1, -0.2, 0], sway: 0.42, spin: -0.7, state: { beat: 0 }, move(t, a, e, { beat }) { bits.forEach(({ m, l }) => { const u = beat * 5 - l.k - l.go * 0.5; m.visible = u > 0 && u < 1; if (m.visible) m.position.lerpVectors(l.A, l.B, u); }); balls.forEach((row, k) => row.forEach((b, i) => { const hit = Math.exp(-(((beat * 5 - k - 0.2 * (i % 2)) * 1.7) ** 2)); b.scale.setScalar(1 + 0.35 * hit); b.material.emissiveIntensity = 0.75 * hit; })); } };
  },
};
