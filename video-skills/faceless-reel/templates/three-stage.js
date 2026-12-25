import { createStage } from "./three-kit.js";

// Starter 3D stage: empty until the agent adds models for its beats.
// See templates/example/three-stage.js for a worked spotlight + workflow scene.
const { renderer, scene, camera } = createStage(document.getElementById("three-stage"), {
  width: 1080,
  height: 1920,
  exposure: 1.18,
  envIntensity: 0.92,
  cameraZ: 6.2,
});

function renderAt() {
  renderer.render(scene, camera);
}

window.addEventListener("hf-seek", (event) => renderAt(event.detail?.time ?? 0));
renderAt(0);
