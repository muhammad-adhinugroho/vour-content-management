window.__buildReelTimeline = function () {
  const M = window.FaceLessMotion;
  const tl = gsap.timeline({ paused: true });

  tl.set("#bg-dark", { autoAlpha: 0 });
  tl.set("#bg-cta", { autoAlpha: 0 });
  tl.set("#b1-wrap", { autoAlpha: 1, scale: 1, transformOrigin: "50% 50%" });
  tl.set("#b1-shock-ring", { autoAlpha: 0, scale: 0.4 });
  tl.set("#b2-dark-wrap", { autoAlpha: 0, y: 20 });
  tl.set("#cta-wrap", { autoAlpha: 0 });

  // Beat 1: Hook
  M.blurWordIn(tl, ".b1-headline", 0.12, { duration: 0.24 });
  tl.fromTo(".b1-hero-pill", { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.30, ease: "back.out(1.8)" }, 0.65)
    .to("#b1-shock-ring", { autoAlpha: 0.9, duration: 0.04 }, 0.65)
    .to("#b1-shock-ring", { autoAlpha: 0, scale: 3.0, duration: 0.50, ease: "power3.out" }, 0.69);

  // Key Transition 1 (Beat 1 -> Beat 2 at speech pause ~2.90s): Crisp dark iris reveal
  tl.to("#b1-wrap", { autoAlpha: 0, duration: 0.16, ease: "power2.in" }, 2.82);
  M.irisWipe(tl, document.getElementById("bg-dark"), 2.90, { duration: 0.20 });
  tl.to(".hud-handle-foot", { color: "#c2c6d2", duration: 0.18 }, 2.90)
    .to("#b2-dark-wrap", { autoAlpha: 1, y: 0, duration: 0.30, ease: "power3.out" }, 3.04);

  // Beat 2 -> CTA (speech pause ~7.08s): Clean straight hard cut synced to beat (no overuse of transitions)
  M.hardCut(tl, "#b2-dark-wrap", null, 7.08);
  tl.set("#bg-dark", { autoAlpha: 0 }, 7.08);
  M.circleAvatarCTA(tl, {
    bgEl: "#bg-cta",
    wrapEl: "#cta-wrap",
    avatarEl: "#cta-avatar-circle",
    titleEl: "#cta-title",
    handleEl: "#cta-handle",
    at: 7.08,
  });
  tl.set(".hud-handle-foot", { autoAlpha: 0 }, 7.08);

  return tl;
};
