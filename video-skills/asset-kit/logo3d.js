// Logos as real 3D: an app tile in the brand's own colours, or the mark itself cut out of a solid.
// Files and colours come from the asset kit (brands.mjs), staged into this folder by the style's build.
import * as THREE from 'three';
import { SVGLoader } from './vendor/loaders/SVGLoader.js';

const LOGOS = new Map();       // id -> {title, tile, fit, src, image, svg}

/** Loads the staged logos; call once before the first frame. data: {id: {title, tile, fit, src}} */
export async function loadLogos(data, base = '') {
  await Promise.all(Object.entries(data ?? {}).map(async ([id, b]) => {
    const url = base + b.src;
    const image = new Image();
    image.src = url;
    const [svg] = await Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error(`logo ${id}: ${r.status} ${url}`); return r.text(); }), image.decode()]);
    LOGOS.set(id, { ...b, id, image, svg });
  }));
}
export function logoInfo(id) {
  const b = LOGOS.get(id);
  if (!b) throw new Error(`logo "${id}" is not in this project (staged: ${[...LOGOS.keys()].join(', ') || 'none'})`);
  return b;
}

/** The tile's front as a flat picture: its colour with the mark centred on it. zoom 1.25 = the mark 25% bigger. */
export function logoCanvas(id, px = 1024, zoom = 1) {
  const b = logoInfo(id), c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.fillStyle = b.tile; g.fillRect(0, 0, px, px);
  const s = px * b.fit * zoom;
  g.drawImage(b.image, (px - s) / 2, (px - s) / 2, s, s);
  return c;
}
export function pictureMaterial(canvas, extra = {}) {          // shown as it is: no light, no tone mapping
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map, toneMapped: false, ...extra });
}

function roundedSquare(size, r) {
  const h = size / 2, s = new THREE.Shape();
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0);
  s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2);
  s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

/** An app tile. The front keeps the exact brand colours; the edge around it is lit by the scene. */
export function logoTile(id, { size = 2.2, depth = 0.42 } = {}) {
  const b = logoInfo(id), bevel = size * 0.03, front = size - bevel * 2;
  const shape = roundedSquare(front, front * 0.225), g = new THREE.Group();
  const body = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 24 });
  body.translate(0, 0, -depth / 2 + bevel);
  g.add(new THREE.Mesh(body, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(b.tile), roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 })));
  const face = new THREE.ShapeGeometry(shape, 24), p = face.attributes.position, uv = face.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / front + 0.5, p.getY(i) / front + 0.5);
  const m = new THREE.Mesh(face, pictureMaterial(logoCanvas(id)));
  m.position.z = depth / 2 + 0.004;
  g.add(m);
  g.userData.logo = id;
  return g;
}

/** The mark itself as a solid; a white mark takes its tile's colour, so it still reads as the brand. Marks drawn with gradients or masks have no flat shape to cut, so they stay a tile. */
export function logoSolid(id, { size = 2.4, depth = 0.4 } = {}) {
  const b = logoInfo(id);
  if (/url\(#|<mask|<image/.test(b.svg)) return logoTile(id, { size, depth });
  const g = new THREE.Group(), inner = new THREE.Group();
  const box = new THREE.Box3();
  const unit = Number(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(b.svg)[1]);
  new SVGLoader().parse(b.svg).paths.forEach((path, i) => {
    let fill = path.userData.style.fill;
    if (!fill || fill === 'none') return;
    if (new THREE.Color().setStyle(fill).getHSL({}).l > 0.9) fill = b.tile;
    // the faces keep the exact brand colour, only the cut edges are lit
    const color = new THREE.Color().setStyle(fill);
    const mat = [new THREE.MeshBasicMaterial({ color, toneMapped: false }), new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.12 })];
    path.toShapes().forEach((shape) => {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: unit * depth / size + i * unit * 0.004, bevelEnabled: true, bevelThickness: unit * 0.012, bevelSize: unit * 0.006, bevelSegments: 3, curveSegments: 16 });
      inner.add(new THREE.Mesh(geo, mat));
    });
  });
  inner.scale.set(1, -1, 1);                       // SVG's y points down
  box.setFromObject(inner);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  inner.position.sub(c);
  inner.traverse((o) => { if (o.isMesh) o.material.forEach((m) => { m.side = THREE.DoubleSide; }); });     // the mirror turns the faces round
  g.add(inner);
  g.scale.setScalar(size / Math.max(s.x, s.y));
  const outer = new THREE.Group(); outer.add(g); outer.userData.logo = id;
  return outer;
}
