import * as THREE from "three";
import { createStage, createSpotlightRig, createWorkflowRow } from "./three-kit.js";

const stageEl = document.getElementById("three-stage");
const { renderer, scene, camera } = createStage(stageEl, {
  width: 1080,
  height: 1920,
  exposure: 1.18,
  envIntensity: 0.92,
  cameraZ: 6.2,
});

// Replace beat windows & workflow steps for each reel topic
const darkGroup = new THREE.Group();
darkGroup.visible = false;
scene.add(darkGroup);

const spotlight = createSpotlightRig("./assets/models/studio-spotlight.glb");
darkGroup.add(spotlight.lampRig);

const workflow = createWorkflowRow([
  { step: "01", label: "INPUT", icon: "code", accent: "#ffffff" },
  { step: "02", label: "PROCESS", icon: "gear", accent: "#60a5fa" },
  { step: "03", label: "OUTPUT", icon: "play", accent: "#ff4d4d" },
]);
darkGroup.add(workflow.row);

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function renderAt(t) {
  // Adjust timestamps to match voiceover words.json
  if (t >= 3.0 && t <= 7.0) {
    darkGroup.visible = true;
    const p = clamp01((t - 3.1) / 3.6);
    const focusX = THREE.MathUtils.lerp(workflow.startX, workflow.endX, p);
    spotlight.lampRig.rotation.z = THREE.MathUtils.lerp(-0.42, 0.42, p);
    workflow.update(focusX, t - 3.0);
  } else {
    darkGroup.visible = false;
  }

  renderer.render(scene, camera);
}

window.addEventListener("hf-seek", (event) => {
  renderAt(event.detail?.time ?? 0);
});

renderAt(0);
