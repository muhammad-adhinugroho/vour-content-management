// Lightbox's 3D hero (library/lightbox/template/objects.js `obj` + `hero`) on the shared three context.
// Loaded with a dynamic import by registers/lightbox.js, so a plan without 3D beats never loads three.
// Same materials, lights, environment and camera as Lightbox's obj(); the accent material is left out so the object
// stays black / white / chrome (the accent belongs to the keyword only; model3D falls back to white / graphite).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { knownObjects, model3D } from './objects3d.js';
import { topicIds, topicModel } from './topic3d.js';

/** Lightbox's MAT() without `acc`. */
function materials() {
  return {
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xe8e8e8, metalness: 1, roughness: 0.13 }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x9a9a9a, metalness: 1, roughness: 0.3 }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x121212, metalness: 0.35, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1 }),
    matte: new THREE.MeshPhysicalMaterial({ color: 0x1a1a1a, roughness: 0.62 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf6f6f6, roughness: 0.35, clearcoat: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.16,
      envMapIntensity: 2.4, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  };
}

/** A topic model animates its own group; the hero motion scales and turns an outer group, so the two never fight. */
function topicHero(inner) {
  const o = new THREE.Group();
  inner.scale.setScalar(1.35);
  const holder = new THREE.Group(); holder.add(inner); o.add(holder);
  o.userData.anim = (age, len) => { inner.userData.anim(age, len); inner.scale.multiplyScalar(1.35); };
  return o;
}

/** Lightbox's camera and renderer settings for the hero (obj defaults: fov 28, dist 12, ACES, exposure 1.08). */
export const LIGHTBOX_CAMERA = { fov: 28, dist: 12, exposure: 1.08 };

/** The ids hero() can render: the V2 models (the browser twin of lib/lightbox-objects.mjs). */
export const lightboxObjects = [...knownObjects, ...topicIds];

/**
 * Lightbox's key / rim / hemisphere lights, RoomEnvironment and object factory. Everything lives in `root`, which the
 * register shows only while one of its beats is on screen.
 */
export function createLightbox3D(three) {
  const M = materials();
  const root = new THREE.Group();
  root.visible = false;
  const key = new THREE.DirectionalLight(0xffffff, 1.8);
  key.position.set(4, 6, 7);
  const rim = new THREE.DirectionalLight(0xffffff, 0.8);
  rim.position.set(-6, 2, 3);
  root.add(key, rim, new THREE.HemisphereLight(0xffffff, 0x555555, 0.4));
  three.scene.add(root);
  const pmrem = new THREE.PMREMGenerator(three.renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  const cache = new Map();
  const objects = [];
  /** The object for a beat (one per id), added to root and hidden; null for an unknown id. */
  function objectFor(beat) {
    if (cache.has(beat.obj)) return cache.get(beat.obj);
    let o = null;
    if (knownObjects.includes(beat.obj) || topicIds.includes(beat.obj)) {
      o = knownObjects.includes(beat.obj) ? model3D(beat.obj, M) : topicHero(topicModel(beat.obj, M, { font: 'PJS', ink: '#1a1a1a', word: beat.keyword?.[0]?.[0] }));
      o.visible = false;
      root.add(o);
      objects.push(o);
    }
    cache.set(beat.obj, o);
    return o;
  }
  return { root, environment, objectFor, objects };
}
