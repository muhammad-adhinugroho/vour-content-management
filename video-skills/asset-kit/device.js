// The local GLB models (assets/Models) on the page: a laptop or phone showing the user's own screen, or any prop.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/libs/meshopt_decoder.module.js';
import { pictureMaterial } from './logo3d.js';

const MODELS = new Map(), PICTURES = new Map();

/** Loads the staged models and pictures; call once before the first frame. models: {id: src}, pictures: [src] */
export async function loadModels(models, pictures = [], base = '') {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all([
    ...Object.entries(models ?? {}).map(async ([id, src]) => MODELS.set(id, (await loader.loadAsync(base + src)).scene)),
    ...pictures.map(async (src) => { const im = new Image(); im.src = base + src; await im.decode(); PICTURES.set(src, im); }),
  ]);
}
export function picture(src) {
  const im = PICTURES.get(src);
  if (!im) throw new Error(`picture "${src}" is not loaded (loaded: ${[...PICTURES.keys()].join(', ') || 'none'})`);
  return im;
}

/** A model centred at the origin, its longest side `size` units. paint: one material for the whole model. */
export function model(id, { size = 3, paint = null } = {}) {
  const src = MODELS.get(id);
  if (!src) throw new Error(`model "${id}" is not in this project (staged: ${[...MODELS.keys()].join(', ') || 'none'})`);
  const inner = src.clone(true), g = new THREE.Group();
  if (paint) inner.traverse((o) => { if (o.isMesh) o.material = paint; });
  g.add(inner);
  const box = new THREE.Box3().setFromObject(inner), s = box.getSize(new THREE.Vector3());
  inner.position.sub(box.getCenter(new THREE.Vector3()));
  g.scale.setScalar(size / Math.max(s.x, s.y, s.z));
  const outer = new THREE.Group(); outer.add(g); outer.userData.model = inner;
  return outer;
}

/** The user's picture cut to a screen: full width from the top, empty space below in the page's last colour. */
function screenCanvas(src, w, h) {
  const im = picture(src), c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  g.drawImage(im, (w - im.naturalWidth * k) / 2, 0, im.naturalWidth * k, im.naturalHeight * k);
  return c;
}
function showOn(g, name, canvas, flipY) {
  let hit = 0;
  g.traverse((o) => {
    if (!o.isMesh || (o.name !== name && !new RegExp(`^${name}\\b`).test(o.material?.name ?? ''))) return;
    o.material = pictureMaterial(canvas); o.material.map.flipY = flipY; hit++;
  });
  if (!hit) throw new Error(`the model has no mesh called ${name}`);
}

/** A laptop that opens on the user's screenshot. open(k): 0 shut, 1 open. */
export function laptop(src, { size = 4 } = {}) {
  const g = model('macbook-pro-m3-rigged', { size });
  const m = g.userData.model, pivot = m.getObjectByName('LidPivot');
  showOn(m, 'Screen', screenCanvas(src, 1728, 1117), true);
  const openX = pivot.userData.lidOpenX ?? 0, shutX = pivot.userData.lidClosedX ?? 1.94;
  g.userData.open = (k) => { pivot.rotation.x = shutX + (openX - shutX) * Math.max(0, Math.min(1, k)); };
  g.userData.open(1);
  return g;
}
/** A phone showing the user's screenshot. */
export function phone(src, { size = 3.6 } = {}) {
  const g = model('iphone-pro', { size });
  showOn(g.userData.model, 'Screen', screenCanvas(src, 1206, 2622), false);
  return g;
}
