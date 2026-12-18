/* Reusable 30fps editorial motion-graphics primitives for HyperFrames + GSAP. */
(function (global) {
  "use strict";

  function toArray(targets) {
    if (!targets) return [];
    if (typeof targets === "string") return Array.from(document.querySelectorAll(targets));
    if (targets instanceof Element) return [targets];
    return Array.from(targets);
  }

  function splitWords(el, className = "fr-word") {
    if (!el) return [];
    const words = el.textContent.trim().split(/\s+/).filter(Boolean);
    el.textContent = "";
    return words.map((word) => {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = word;
      el.appendChild(span);
      return span;
    });
  }

  function splitChars(el, className = "fr-char") {
    if (!el) return [];
    const chars = Array.from(el.textContent);
    el.textContent = "";
    return chars.map((ch) => {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = ch === " " ? "\u00A0" : ch;
      el.appendChild(span);
      return span;
    });
  }

  /* Clean straight hard cut synced to a speech pause or audio beat (zero muddy cross-fade overlap). */
  function hardCut(tl, outEl, inEl, at, opts = {}) {
    if (outEl) {
      tl.set(outEl, { autoAlpha: 0 }, at);
    }
    if (inEl) {
      tl.set(inEl, { x: 0, y: 0, filter: "blur(0px)" }, at);
      if (opts.settle === false) {
        tl.set(inEl, { autoAlpha: 1, scale: 1 }, at);
      } else {
        tl.fromTo(
          inEl,
          { autoAlpha: 1, scale: opts.scale ?? 0.985 },
          { scale: 1, duration: opts.duration ?? 0.14, ease: "power2.out" },
          at
        );
      }
    }
    return tl;
  }

  /* 5-7 frame editorial blur-rack word entrance on DOM text spans (never apply filter to <video>). */
  function blurWordIn(tl, targets, at = 0, opts = {}) {
    const els = toArray(targets);
    if (!els.length) return tl;
    const duration = opts.duration ?? 0.22; // ~6-7 frames at 30fps
    const y = opts.y ?? 14;
    const scale = opts.scale ?? 0.92;
    const blurPx = opts.blurPx ?? 8;
    const step = opts.step ?? 0.065;
    const timestamps = opts.timestamps || null;

    els.forEach((el, i) => {
      const t = timestamps && typeof timestamps[i] === "number" ? timestamps[i] : at + i * step;
      tl.fromTo(
        el,
        {
          autoAlpha: 0,
          y,
          scale,
          filter: `blur(${blurPx}px)`,
        },
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration,
          ease: opts.ease || "power3.out",
        },
        t
      );
    });
    return tl;
  }

  /* 14-frame (0.47s) horizontal whip-pan between two non-video stage containers. */
  function whipPan(tl, outEl, inEl, at, opts = {}) {
    const dist = opts.distance ?? 1080;
    const dir = opts.direction === "right" ? 1 : -1;
    const duration = opts.duration ?? 0.47;
    if (outEl) {
      tl.to(
        outEl,
        {
          x: dir * dist * 0.55,
          autoAlpha: 0,
          filter: opts.blur ? `blur(${opts.blur}px)` : "blur(6px)",
          duration: duration * 0.65,
          ease: "power2.in",
        },
        at
      );
    }
    if (inEl) {
      tl.fromTo(
        inEl,
        {
          x: -dir * dist * 0.55,
          autoAlpha: 0,
          filter: opts.blur ? `blur(${opts.blur}px)` : "blur(6px)",
        },
        {
          x: 0,
          autoAlpha: 1,
          filter: "blur(0px)",
          duration,
          ease: "power3.out",
        },
        at + 0.08
      );
    }
    return tl;
  }

  /* 14-frame (0.47s) rotated blur-rack focal reveal. */
  function tiltRackIn(tl, el, at, opts = {}) {
    if (!el) return tl;
    const duration = opts.duration ?? 0.47;
    tl.fromTo(
      el,
      {
        autoAlpha: 0,
        rotation: opts.rotation ?? -8,
        scale: opts.scale ?? 0.94,
        y: opts.y ?? 26,
        filter: `blur(${opts.blurPx ?? 10}px)`,
      },
      {
        autoAlpha: 1,
        rotation: 0,
        scale: 1,
        y: 0,
        filter: "blur(0px)",
        duration,
        ease: opts.ease || "power3.out",
      },
      at
    );
    return tl;
  }

  /* 6-frame (0.20s) expanding circle iris reveal (reference 09/10 transition). */
  function irisWipe(tl, overlayEl, at, opts = {}) {
    if (!overlayEl) return tl;
    const cx = opts.cx || "50%";
    const cy = opts.cy || "50%";
    const duration = opts.duration ?? 0.20;
    tl.set(overlayEl, { autoAlpha: 1, clipPath: `circle(0% at ${cx} ${cy})` }, at);
    tl.to(
      overlayEl,
      {
        clipPath: `circle(85% at ${cx} ${cy})`,
        duration,
        ease: opts.ease || "power2.inOut",
      },
      at
    );
    return tl;
  }

  /* Reference 06 signature: angled pill unfurl + solid stroke tree/branch connector + pin + click reaction. */
  function unfurlPillConnector(tl, opts = {}) {
    const {
      pillEl,
      trunkPathEl,
      linePathEl,
      pinEl,
      dotEl,
      cursorEl,
      rippleEl,
      strikeEl,
      revealEl,
      activeColor = "#ef4444",
      startAt = 0,
      clickAt = startAt + 0.42,
      cursorStart = { x: 860, y: 1260 },
      cursorTarget = { x: 816, y: 657 },
    } = opts;

    if (pillEl) {
      tl.fromTo(
        pillEl,
        {
          autoAlpha: 0,
          rotation: opts.rotation ?? -14,
          scaleX: 0.25,
          scaleY: 0.86,
          y: 24,
        },
        {
          autoAlpha: 1,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          y: 0,
          duration: 0.34,
          ease: "power3.out",
        },
        startAt
      );
    }

    let lineDelay = 0.06;
    if (trunkPathEl && typeof trunkPathEl.getTotalLength === "function") {
      const tLen = trunkPathEl.getTotalLength();
      tl.set(trunkPathEl, { strokeDasharray: tLen, strokeDashoffset: tLen, autoAlpha: 1 }, startAt);
      tl.to(
        trunkPathEl,
        {
          strokeDashoffset: 0,
          duration: 0.22,
          ease: "power2.out",
        },
        startAt + 0.02
      );
      lineDelay = 0.16;
    }

    if (linePathEl && typeof linePathEl.getTotalLength === "function") {
      const len = linePathEl.getTotalLength();
      tl.set(linePathEl, { strokeDasharray: len, strokeDashoffset: len, autoAlpha: 1 }, startAt);
      tl.to(
        linePathEl,
        {
          strokeDashoffset: 0,
          duration: 0.20,
          ease: "power2.out",
        },
        startAt + lineDelay
      );
    }

    if (pinEl) {
      tl.fromTo(
        pinEl,
        { autoAlpha: 0, scale: 0.4 },
        { autoAlpha: 1, scale: 1, duration: 0.14, ease: "back.out(2)" },
        startAt + lineDelay + 0.14
      );
    }

    if (cursorEl) {
      tl.fromTo(
        cursorEl,
        { x: cursorStart.x, y: cursorStart.y, autoAlpha: 0, scale: 1 },
        { autoAlpha: 1, duration: 0.14, ease: "power2.out" },
        startAt
      )
        .to(
          cursorEl,
          { x: cursorTarget.x, y: cursorTarget.y, duration: Math.max(0.18, clickAt - startAt - 0.06), ease: "power3.inOut" },
          startAt + 0.04
        )
        .to(cursorEl, { scale: 0.74, duration: 0.06, ease: "power2.in" }, clickAt)
        .to(cursorEl, { scale: 1, duration: 0.10, ease: "back.out(2.2)" }, clickAt + 0.06);
    }

    if (rippleEl) {
      tl.to(rippleEl, { autoAlpha: 0.85, scale: 0.5, duration: 0.02 }, clickAt)
        .to(rippleEl, { autoAlpha: 0, scale: 2.2, duration: 0.32, ease: "power2.out" }, clickAt + 0.02);
    }

    if (strikeEl) {
      tl.fromTo(
        strikeEl,
        { scaleX: 0, autoAlpha: 1 },
        { scaleX: 1, duration: 0.20, ease: "power3.out" },
        clickAt + 0.04
      );
    }

    if (activeColor) {
      if (dotEl) {
        tl.to(dotEl, { backgroundColor: activeColor, duration: 0.16 }, clickAt + 0.04);
      }
      if (linePathEl) {
        tl.to(linePathEl, { stroke: activeColor, strokeOpacity: 0.88, duration: 0.18 }, clickAt + 0.04);
      }
      if (pinEl) {
        tl.to(pinEl, { fill: activeColor, duration: 0.18 }, clickAt + 0.04);
      }
    }

    if (revealEl) {
      tl.fromTo(
        revealEl,
        { autoAlpha: 0, y: 12, scale: 0.94 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: "back.out(1.6)" },
        clickAt + 0.06
      );
    }

    return tl;
  }

  /* Synchronize swapped feature headers + explainer pills + bottom status labels deterministically. */
  function syncPhaseHeaders(tl, phases) {
    if (!Array.isArray(phases) || !phases.length) return tl;
    phases.forEach((ph, idx) => {
      if (idx === 0) {
        if (ph.headerEl) tl.set(ph.headerEl, { autoAlpha: 1, y: 0 }, ph.at);
        if (ph.msgEl) tl.set(ph.msgEl, { autoAlpha: 1 }, ph.at);
        return;
      }
      const prev = phases[idx - 1];
      if (prev.headerEl) tl.to(prev.headerEl, { autoAlpha: 0, y: -18, duration: 0.16, ease: "power2.in" }, ph.at - 0.08);
      if (ph.headerEl) tl.fromTo(ph.headerEl, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.24, ease: "power3.out" }, ph.at);
      if (prev.msgEl) tl.to(prev.msgEl, { autoAlpha: 0, duration: 0.12 }, ph.at - 0.06);
      if (ph.msgEl) tl.to(ph.msgEl, { autoAlpha: 1, duration: 0.16 }, ph.at);
    });
    return tl;
  }

  /* Per-character kinetic spring (Staggered typography hero). */
  function kineticChars(tl, chars, at, opts = {}) {
    const els = toArray(chars);
    if (!els.length) return tl;
    tl.fromTo(
      els,
      { y: opts.y ?? 58, autoAlpha: 0, scale: opts.scale ?? 0.82 },
      {
        y: 0,
        autoAlpha: 1,
        scale: 1,
        duration: opts.duration ?? 0.34,
        stagger: opts.stagger ?? 0.024,
        ease: opts.ease || "back.out(1.7)",
      },
      at
    );
    return tl;
  }

  /* Pure white creator CTA end card (Circle headshot + italic CTA + @handle). */
  function circleAvatarCTA(tl, opts = {}) {
    const { wrapEl, bgEl, avatarEl, titleEl, handleEl, at = 0 } = opts;
    if (bgEl) {
      tl.to(bgEl, { autoAlpha: 1, duration: 0.14, ease: "power2.out" }, at);
    }
    if (wrapEl) {
      tl.set(wrapEl, { autoAlpha: 1 }, at);
    }
    if (avatarEl) {
      tl.fromTo(
        avatarEl,
        { scale: 0.84, autoAlpha: 0, y: 16 },
        { scale: 1, autoAlpha: 1, y: 0, duration: 0.26, ease: "back.out(1.5)" },
        at + 0.03
      );
    }
    if (titleEl) {
      tl.fromTo(
        titleEl,
        { y: 20, autoAlpha: 0, filter: "blur(6px)" },
        { y: 0, autoAlpha: 1, filter: "blur(0px)", duration: 0.22, ease: "power3.out" },
        at + 0.12
      );
    }
    if (handleEl) {
      tl.fromTo(
        handleEl,
        { y: 14, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.18, ease: "power2.out" },
        at + 0.20
      );
    }
    return tl;
  }

  global.FaceLessMotion = {
    splitWords,
    splitChars,
    hardCut,
    blurWordIn,
    whipPan,
    tiltRackIn,
    irisWipe,
    unfurlPillConnector,
    syncPhaseHeaders,
    kineticChars,
    circleAvatarCTA,
  };
})(window);
