// Starter timeline: empty until the agent writes beats from the voiceover's words.json.
// See templates/example/timeline.js for a worked hook / 3D workflow / CTA reel.
window.__buildReelTimeline = function () {
  const tl = gsap.timeline({ paused: true });
  tl.set("#bg-dark", { autoAlpha: 0 });
  tl.set("#bg-cta", { autoAlpha: 0 });
  return tl;
};
