import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

function baseName(name) {
  return (name || "").replace(/\.\d+$/, "");
}

/**
 * Create a deterministic 9:16 PBR WebGL stage wired with RoomEnvironment studio reflections.
 */
export function createStage(canvas, opts = {}) {
  const width = opts.width || 1080;
  const height = opts.height || 1920;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov || 34, width / height, 0.05, 80);
  camera.position.set(0, 0, opts.cameraZ ?? 6.2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = opts.envIntensity ?? 0.9;

  const keyLight = new THREE.DirectionalLight(0xffffff, opts.keyIntensity ?? 1.8);
  keyLight.position.set(3.2, 4.5, 4.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdce6ff, opts.rimIntensity ?? 0.85);
  rimLight.position.set(-4.0, 2.0, -3.0);
  scene.add(rimLight);

  const ambient = new THREE.AmbientLight(0xffffff, opts.ambientIntensity ?? 0.45);
  scene.add(ambient);

  return { renderer, scene, camera, envTex, pmrem, keyLight, rimLight, ambient };
}

/**
 * Center a loaded object around its bounding box center and normalize its largest or target height.
 */
export function centerAndScale(object, opts = {}) {
  const pivot = new THREE.Group();
  pivot.add(object);

  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  object.position.sub(center);

  const axisDim = opts.matchAxis === "width" ? size.x : opts.matchAxis === "max" ? Math.max(size.x, size.y, size.z) : size.y;
  const targetSize = opts.targetSize ?? 2.4;
  if (axisDim > 0) {
    const s = targetSize / axisDim;
    pivot.scale.setScalar(s);
  }
  pivot.updateMatrixWorld(true);
  return { root: pivot, model: object, size, center };
}

/**
 * Synchronously kick off GLB load into THREE.DefaultLoadingManager so HyperFrames waits for readiness.
 */
export async function loadGLB(url, opts = {}) {
  const gltf = await loader.loadAsync(url);
  const raw = gltf.scene;

  const materials = new Map();
  const meshes = new Map();
  raw.traverse((node) => {
    if (node.isMesh) {
      meshes.set(node.name, node);
      if (node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((mat) => {
          if (mat?.name) materials.set(baseName(mat.name), mat);
        });
      }
    }
  });

  if (opts.center === false) {
    const root = new THREE.Group();
    root.add(raw);
    return { root, model: raw, materials, meshes, animations: gltf.animations || [] };
  }

  const normalized = centerAndScale(raw, opts);
  return { ...normalized, materials, meshes, animations: gltf.animations || [] };
}

/**
 * Bind a 2D HTMLCanvasElement (with flipY=false for top-down glTF screen UVs) onto MIT iphone-pro/ipad-pro GLBs.
 */
export function applyPhoneScreenCanvas(deviceResult, screenCanvas, opts = {}) {
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.flipY = false;
  screenTex.minFilter = THREE.LinearFilter;
  screenTex.magFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTex,
    color: 0xffffff,
    toneMapped: false,
  });

  const finishes = {
    titaniumDark: { frame: "#2a2b30", back: "#1e1f24", accent: "#121317" },
    titaniumNatural: { frame: "#9d9ea4", back: "#7e8086", accent: "#45464c" },
    graphite: { frame: "#1b1c20", back: "#15161a", accent: "#0b0c0e" },
  };
  const finish = finishes[opts.finish || "graphite"] || finishes.graphite;

  deviceResult.model.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const matBase = baseName(obj.material.name);
    if (matBase === "Screen") {
      obj.material = screenMat;
    } else if (matBase === "Glass") {
      obj.material = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: opts.glassOpacity ?? 0.08,
        roughness: 0.05,
        metalness: 0.0,
        reflectivity: 0.9,
        depthWrite: false,
      });
    } else if (matBase === "Frame") {
      obj.material = obj.material.clone();
      obj.material.color.set(finish.frame);
      obj.material.metalness = 0.88;
      obj.material.roughness = 0.24;
    } else if (matBase === "BackPanel" || matBase === "BackGlass") {
      obj.material = obj.material.clone();
      obj.material.color.set(finish.back);
      obj.material.metalness = 0.45;
      obj.material.roughness = 0.38;
    } else if (matBase === "FrameAccent") {
      obj.material = obj.material.clone();
      obj.material.color.set(finish.accent);
      obj.material.metalness = 0.92;
      obj.material.roughness = 0.18;
    }
  });

  return { screenTex, screenMat };
}

/**
 * Natural double-feathered additive ShaderMaterial volumetric beam cone pointing down (-Y) from apex at (0,0,0).
 */
export function createLightBeamCone(opts = {}) {
  const topR = opts.topRadius ?? 0.20;
  const botR = opts.bottomRadius ?? 2.15;
  const height = opts.height ?? 5.0;
  const geo = new THREE.CylinderGeometry(topR, botR, height, 64, 1, true);
  geo.translate(0, -height / 2, 0);

  const color = new THREE.Color(opts.color ?? 0xfff8ef);
  const edgePower = opts.edgePower ?? 3.2;
  const falloffPower = opts.falloffPower ?? 2.2;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: color },
      uOpacity: { value: opts.opacity ?? 0.24 },
      uEdgePower: { value: edgePower },
      uFalloffPower: { value: falloffPower },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uEdgePower;
      uniform float uFalloffPower;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float facing = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float edge = pow(facing, uEdgePower);
        float decay = pow(vUv.y, uFalloffPower);
        float lensEntry = smoothstep(1.0, 0.94, vUv.y);
        float bottomFeather = smoothstep(0.0, 0.22, vUv.y);
        float alpha = decay * lensEntry * bottomFeather * edge * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, material: mat };
}

/**
 * Draw authentic iOS status bar (9:41 + signal + Wi-Fi + battery) flanking DynamicIsland on 1206x2622 canvases.
 */
export function drawIOSStatusBar(ctx, width = 1206, opts = {}) {
  const dark = opts.dark ?? false;
  const fg = dark ? "#ffffff" : "#111216";
  const muted = dark ? "rgba(255, 255, 255, 0.35)" : "rgba(17, 18, 22, 0.28)";
  const scale = width / 1206;

  ctx.save();
  ctx.scale(scale, scale);

  ctx.fillStyle = fg;
  ctx.font = "700 44px -apple-system, 'SF Pro Text', sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(opts.time || "9:41", 104, 118);

  const barHeights = [13, 19, 25, 31];
  for (let b = 0; b < 4; b++) {
    ctx.fillStyle = b < 3 ? fg : muted;
    ctx.beginPath();
    ctx.roundRect(844 + b * 14, 132 - barHeights[b], 9, barHeights[b], 3);
    ctx.fill();
  }

  ctx.strokeStyle = fg;
  ctx.lineCap = "round";
  [26, 18, 10].forEach((radius) => {
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(942, 130, radius, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();
  });
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(942, 130, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = dark ? "rgba(255, 255, 255, 0.5)" : "rgba(17, 18, 22, 0.45)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(996, 101, 76, 36, 10);
  ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  ctx.roundRect(1076, 112, 6, 14, 2.5);
  ctx.fill();
  ctx.fillStyle = "#16a34a";
  ctx.beginPath();
  ctx.roundRect(1002, 107, 56, 24, 6);
  ctx.fill();

  ctx.restore();
}

/**
 * Collinear GLB studio spotlight rig + dual volumetric scatter/core cones + lens bloom halo.
 */
export function createSpotlightRig(glbUrl = "./assets/models/studio-spotlight.glb", opts = {}) {
  const lampRig = new THREE.Group();
  lampRig.position.set(opts.x ?? 0, opts.y ?? 1.56, opts.z ?? -0.15);

  const mountRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.72, 20),
    new THREE.MeshStandardMaterial({ color: 0x454852, metalness: 0.85, roughness: 0.28 })
  );
  mountRod.position.set(0, 0.42, 0);
  lampRig.add(mountRod);

  const headTiltGroup = new THREE.Group();
  headTiltGroup.rotation.x = opts.forwardTilt ?? -0.18;
  lampRig.add(headTiltGroup);

  const outerBeam = createLightBeamCone({
    topRadius: 0.21,
    bottomRadius: 2.05,
    height: 4.9,
    color: 0xf4f7ff,
    opacity: 0.22,
    edgePower: 3.3,
    falloffPower: 2.1,
  });
  outerBeam.mesh.position.set(0, -0.10, 0);
  headTiltGroup.add(outerBeam.mesh);

  const coreBeam = createLightBeamCone({
    topRadius: 0.13,
    bottomRadius: 1.02,
    height: 4.1,
    color: 0xfff8ed,
    opacity: 0.26,
    edgePower: 3.6,
    falloffPower: 2.35,
  });
  coreBeam.mesh.position.set(0, -0.10, 0);
  headTiltGroup.add(coreBeam.mesh);

  const haloCanvas = document.createElement("canvas");
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hctx = haloCanvas.getContext("2d");
  const hgrad = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hgrad.addColorStop(0, "rgba(255, 250, 240, 0.65)");
  hgrad.addColorStop(0.42, "rgba(255, 248, 232, 0.22)");
  hgrad.addColorStop(1, "rgba(255, 248, 232, 0.0)");
  hctx.fillStyle = hgrad;
  hctx.fillRect(0, 0, 128, 128);

  const lensHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(haloCanvas),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  lensHalo.scale.set(0.95, 0.95, 1);
  lensHalo.position.set(0, -0.14, 0.04);
  headTiltGroup.add(lensHalo);

  const stageSpot = new THREE.SpotLight(0xfffaf2, opts.spotIntensity ?? 28, 10, Math.PI * 0.23, 0.72, 1.4);
  stageSpot.position.set(0, -0.10, 0);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -2.5, 0);
  headTiltGroup.add(spotTarget);
  stageSpot.target = spotTarget;
  headTiltGroup.add(stageSpot);

  loadGLB(glbUrl, { targetSize: opts.targetSize ?? 0.72, matchAxis: "max" }).then((res) => {
    res.model.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if ((obj.material.name || "").includes("glass")) {
        obj.material = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff5e4,
          emissiveIntensity: 1.95,
          roughness: 0.12,
          metalness: 0.05,
        });
      } else if (opts.recolorBody !== false) {
        obj.material = obj.material.clone();
        obj.material.color.setHex(opts.bodyColor ?? 0x6c727f);
        obj.material.metalness = 0.86;
        obj.material.roughness = 0.24;
      }
    });
    const isHanging = glbUrl.includes("hanging");
    res.root.rotation.set(isHanging ? 0 : (opts.modelRotX ?? Math.PI * 0.5), 0, 0);
    res.root.position.set(0, isHanging ? (opts.modelOffsetY ?? 0.24) : 0.04, 0);
    headTiltGroup.add(res.root);
  });

  return { lampRig, headTiltGroup, outerBeam, coreBeam, lensHalo, stageSpot };
}

/**
 * Bind a 2D HTMLCanvasElement + lid-hinge controller onto Space Black macbook-pro-m3-rigged.glb.
 */
export function rigMacbookPro(macResult, screenCanvas, opts = {}) {
  const source = macResult.model;
  const pivot = source.getObjectByName("LidPivot");
  const screenMesh = source.getObjectByName("Screen");

  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.flipY = opts.flipY ?? true;
  screenTex.minFilter = THREE.LinearFilter;
  screenTex.magFilter = THREE.LinearFilter;

  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTex,
    color: 0xffffff,
    toneMapped: false,
  });
  if (screenMesh && screenMesh.isMesh) {
    screenMesh.material = screenMat;
  }

  source.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => {
      if (m && "envMapIntensity" in m) m.envMapIntensity = opts.envIntensity ?? 1.15;
    });
  });

  const e = (pivot && pivot.userData) || {};
  const hingeY = pivot ? pivot.position.y : -0.5;
  const hingeZ = pivot ? pivot.position.z : -12.2;
  const seat = {
    hingeY,
    hingeZ,
    relY: (e.screenBottomY ?? 1.25) - hingeY,
    relZ: (e.screenBottomZ ?? -13.2) - hingeZ,
    targetY: e.seatTargetY ?? 0.7,
    openX: e.lidOpenX ?? 0,
    closedX: e.lidClosedX ?? 1.94,
  };

  function setOpen(openAmount) {
    if (!pivot) return;
    const k = Math.max(0, Math.min(1, openAmount));
    const theta = seat.closedX + (seat.openX - seat.closedX) * k;
    pivot.rotation.x = theta;
    const screenBottomY = seat.hingeY + seat.relY * Math.cos(theta) - seat.relZ * Math.sin(theta);
    const lift = Math.max(0, seat.targetY - screenBottomY);
    pivot.position.y = seat.hingeY + lift;
  }

  setOpen(opts.initialOpen ?? 1);
  return { screenTex, screenMat, setOpen, pivot };
}

function makeRoundedRectGeo(w, h, d, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const bev = Math.min(0.02, Math.min(w, h) * 0.18);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function makeGearGeo(outerR = 0.095, innerR = 0.07, teeth = 8, holeR = 0.03, depth = 0.026) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const pts = [
      [Math.cos(a0) * innerR, Math.sin(a0) * innerR],
      [Math.cos(a0 + step * 0.22) * innerR, Math.sin(a0 + step * 0.22) * innerR],
      [Math.cos(a0 + step * 0.42) * outerR, Math.sin(a0 + step * 0.42) * outerR],
      [Math.cos(a0 + step * 0.64) * outerR, Math.sin(a0 + step * 0.64) * outerR],
      [Math.cos(a0 + step * 0.84) * innerR, Math.sin(a0 + step * 0.84) * innerR],
    ];
    pts.forEach(([px, py], pi) => {
      if (i === 0 && pi === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Reusable Left-to-Right 3D workflow row linked by directional arrow connectors.
 * steps: [{ step: "01", label: "CLONE", icon: "code" | "waveform" | "gear" | "server" | "play", accent: "#60a5fa" }]
 */
export function createWorkflowRow(steps = [], opts = {}) {
  const row = new THREE.Group();
  row.position.set(opts.x ?? 0, opts.y ?? 0.34, opts.z ?? 0);

  const count = Math.max(1, steps.length);
  const spacing = opts.spacing ?? (count <= 3 ? 0.74 : 0.56);
  const cardW = opts.cardWidth ?? (count <= 3 ? 0.51 : 0.42);
  const cardH = opts.cardHeight ?? (count <= 3 ? 0.55 : 0.46);
  const startX = -((count - 1) * spacing) / 2;

  const tileGeo = makeRoundedRectGeo(cardW, cardH, 0.1, 0.085);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: 0x151821,
    metalness: 0.28,
    roughness: 0.26,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });

  const nodes = [];
  const animated = [];

  steps.forEach((cfg, i) => {
    const nx = startX + i * spacing;
    const mat = baseMat.clone();
    const tile = new THREE.Mesh(tileGeo, mat);
    tile.position.set(nx, 0, 0);

    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(tileGeo, 24),
      new THREE.LineBasicMaterial({ color: 0x73798a, transparent: true, opacity: 0.5 })
    );
    tile.add(wire);

    // Card header badge & bottom uppercase label
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 552;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(18, 21, 30, 0.94)";
    ctx.beginPath();
    ctx.roundRect(12, 12, 488, 528, 72);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.beginPath();
    ctx.roundRect(46, 42, 92, 46, 23);
    ctx.fill();
    ctx.fillStyle = "#e5e7eb";
    ctx.font = "700 26px -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(cfg.step || String(i + 1).padStart(2, "0"), 92, 66);

    ctx.fillStyle = cfg.accent || "#ffffff";
    ctx.beginPath();
    ctx.arc(442, 65, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f9fafb";
    ctx.font = "700 40px -apple-system, sans-serif";
    ctx.fillText(cfg.label || "STEP", 256, 476);

    const faceTex = new THREE.CanvasTexture(c);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW - 0.02, cardH - 0.02),
      new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, toneMapped: false })
    );
    face.position.z = 0.072;
    tile.add(face);

    const iconHolder = new THREE.Group();
    iconHolder.position.set(0, 0.02, 0.102);
    tile.add(iconHolder);

    const iconKind = cfg.icon || "code";
    const brightMat = new THREE.MeshStandardMaterial({ color: 0xf3f4f8, metalness: 0.35, roughness: 0.22, emissive: 0x1e2230 });
    if (iconKind === "waveform") {
      [0.065, 0.125, 0.18, 0.125, 0.065].forEach((bh, bi) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.026, bh, 0.024), brightMat);
        bar.position.x = (bi - 2) * 0.046;
        iconHolder.add(bar);
        animated.push({ type: "eq", mesh: bar, phase: bi * 0.95 });
      });
    } else if (iconKind === "gear") {
      const gear = new THREE.Mesh(makeGearGeo(), brightMat);
      iconHolder.add(gear);
      animated.push({ type: "spin", mesh: gear });
    } else if (iconKind === "server") {
      [-0.055, 0, 0.055].forEach((ry, ri) => {
        const rack = new THREE.Mesh(makeRoundedRectGeo(0.21, 0.036, 0.024, 0.008), brightMat);
        rack.position.y = ry;
        iconHolder.add(rack);
        animated.push({ type: "pulse", mesh: rack, phase: ri * 1.1 });
      });
    } else if (iconKind === "play") {
      const s = new THREE.Shape();
      s.moveTo(-0.048, -0.055);
      s.lineTo(0.065, 0);
      s.lineTo(-0.048, 0.055);
      s.closePath();
      const tri = new THREE.Mesh(
        new THREE.ExtrudeGeometry(s, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }),
        new THREE.MeshStandardMaterial({ color: cfg.accent || 0xff4d4d, metalness: 0.2, roughness: 0.22, emissive: 0x551212 })
      );
      tri.geometry.center();
      iconHolder.add(tri);
      animated.push({ type: "pulse", mesh: tri, phase: 0 });
    } else {
      // "code" chevron + bracket bars (`< />`)
      [-0.045, 0, 0.045].forEach((ly, li) => {
        const w = li === 1 ? 0.14 : 0.19;
        const bar = new THREE.Mesh(makeRoundedRectGeo(w, 0.028, 0.02, 0.007), brightMat);
        bar.position.set(li === 1 ? 0.02 : 0, ly, 0);
        iconHolder.add(bar);
      });
    }

    row.add(tile);
    nodes.push({ tile, mat, wire, x: nx });

    if (i < count - 1) {
      const connX = nx + spacing / 2;
      const arrowMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.85, roughness: 0.2 });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, Math.max(0.08, spacing - cardW - 0.08), 16), arrowMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(connX - 0.018, 0, 0);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.064, 16), arrowMat);
      head.rotation.z = -Math.PI / 2;
      head.position.set(connX + 0.052, 0, 0);
      row.add(shaft, head);
    }
  });

  function update(focusX, t) {
    animated.forEach((item) => {
      if (item.type === "eq") item.mesh.scale.y = 0.75 + 0.55 * Math.abs(Math.sin(t * 5.2 + item.phase));
      else if (item.type === "spin") item.mesh.rotation.z = -t * 1.85;
      else if (item.type === "pulse") item.mesh.scale.setScalar(1 + 0.08 * Math.max(0, Math.sin(t * 4.0 + item.phase)));
    });
    nodes.forEach((nt) => {
      const dist = Math.abs(focusX - nt.x);
      const prox = Math.max(0, 1 - dist / (spacing * 0.84));
      nt.mat.emissive.setHex(0x23293a).multiplyScalar(0.35 + prox * 1.85);
      nt.wire.material.opacity = 0.42 + prox * 0.52;
      nt.tile.scale.setScalar(1 + prox * 0.085);
    });
  }

  return { row, nodes, update, startX, endX: startX + (count - 1) * spacing };
}

/**
 * Create a tactile 3D glossy/beveled icon tile themed for the 6 signature presets:
 * mode: "amethyst" | "graphite" | "cobalt" | "cortex" | "popout" | "eclipse"
 * icon: "play" | "label" | "starburst" | "code"
 */
export function createGlossyIconTile(opts = {}) {
  const mode = opts.mode || "graphite";
  const w = opts.width ?? 0.62;
  const h = opts.height ?? 0.62;
  const depth = opts.depth ?? 0.12;
  const radius = opts.radius ?? 0.13;

  const palettes = {
    amethyst: { body: 0x7c3aed, rim: 0xc4b5fd, emissive: 0x2e1065, metal: 0.18, rough: 0.12, icon: 0xffffff, trans: 0.92 },
    cobalt: { body: 0x2563eb, rim: 0x93c5fd, emissive: 0x0f2766, metal: 0.32, rough: 0.18, icon: 0xffffff, trans: 1.0 },
    cortex: { body: 0x16291b, rim: 0x4ade80, emissive: 0x0f3b1e, metal: 0.4, rough: 0.25, icon: 0x86efac, trans: 1.0 },
    popout: { body: 0x18181b, rim: 0xef4444, emissive: 0x450a0a, metal: 0.35, rough: 0.22, icon: 0xfef2f2, trans: 1.0 },
    eclipse: { body: 0x18181b, rim: 0xdc2626, emissive: 0x3b0808, metal: 0.45, rough: 0.24, icon: 0xfafafa, trans: 1.0 },
    graphite: { body: opts.dark ? 0x18181b : 0xf4f4f5, rim: opts.dark ? 0x52525b : 0xd4d4d8, emissive: 0x000000, metal: 0.22, rough: 0.18, icon: opts.dark ? 0xffffff : 0x18181b, trans: 1.0 },
  };
  const pal = palettes[mode] || palettes.graphite;

  const tileGeo = makeRoundedRectGeo(w, h, depth, radius);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: pal.body,
    emissive: pal.emissive,
    emissiveIntensity: 0.45,
    metalness: pal.metal,
    roughness: pal.rough,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    transparent: pal.trans < 1,
    opacity: pal.trans,
  });

  const group = new THREE.Group();
  const body = new THREE.Mesh(tileGeo, bodyMat);
  const edge = new THREE.LineSegments(
    new THREE.EdgesGeometry(tileGeo, 24),
    new THREE.LineBasicMaterial({ color: pal.rim, transparent: true, opacity: 0.65 })
  );
  body.add(edge);
  group.add(body);

  const iconMat = new THREE.MeshStandardMaterial({
    color: pal.icon,
    emissive: pal.icon,
    emissiveIntensity: mode === "cortex" || mode === "popout" ? 0.55 : 0.08,
    metalness: 0.15,
    roughness: 0.2,
  });

  const iconKind = opts.icon || "play";
  if (iconKind === "label" && opts.label) {
    const lc = document.createElement("canvas");
    lc.width = 512;
    lc.height = 512;
    const lctx = lc.getContext("2d");
    lctx.fillStyle = mode === "graphite" && !opts.dark ? "#ffffff" : "#111216";
    lctx.beginPath();
    lctx.roundRect(64, 64, 384, 384, 72);
    lctx.strokeStyle = `#${pal.icon.toString(16).padStart(6, "0")}`;
    lctx.lineWidth = 24;
    lctx.stroke();
    lctx.fillStyle = lctx.strokeStyle;
    lctx.font = "900 172px -apple-system, sans-serif";
    lctx.textAlign = "center";
    lctx.textBaseline = "middle";
    lctx.fillText(opts.label, 256, 268);
    const ltex = new THREE.CanvasTexture(lc);
    ltex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.86, h * 0.86),
      new THREE.MeshBasicMaterial({ map: ltex, transparent: true, toneMapped: false })
    );
    face.position.z = depth / 2 + 0.025;
    group.add(face);
  } else {
    const s = new THREE.Shape();
    s.moveTo(-0.08, -0.095);
    s.lineTo(0.11, 0);
    s.lineTo(-0.08, 0.095);
    s.closePath();
    const tri = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }),
      iconMat
    );
    tri.geometry.center();
    tri.position.z = depth / 2 + 0.028;
    group.add(tri);
  }

  return group;
}
