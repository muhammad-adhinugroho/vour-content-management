// Seekable canvas components. All timing is derived from normalized timeline position.
(() => {
  const groups = {
    "Perangkat & produk":
      "browser laptop phone tablet monitor responsive redesign dashboard shop",
    Development:
      "editor terminal files diff git api database cloud server flow",
    "AI & media": "neural chip robot gpu chat waveform quote",
    Web3: "bitcoin ethereum wallet blockchain candles",
    Keamanan: "shield fingerprint encryption alert",
    Antarmuka: "search button cursor progress notification",
  };
  const kinds = Object.values(groups).join(" ").split(" ");
  const clamp = (x) => Math.max(0, Math.min(1, x));
  function draw(canvas, kind, p, opts = {}) {
    if (!kinds.includes(kind)) throw Error("Unknown tech component " + kind);
    const c = canvas.getContext("2d"),
      mono = opts.theme === "graphite",
      ink = "#15181f",
      white = "#fff",
      paper = "#f3f5f8",
      muted = "#737985",
      accent = mono ? "#494949" : opts.accent || "#f0352b",
      soft = mono ? "#ddd" : "#ffe5df";
    const phase = (a = 0, b = 1) => clamp((p - a) / (b - a)),
      ease = (a, b) => 1 - (1 - phase(a, b)) ** 3;
    const values = opts.values || [22, 54, 42, 71, 55, 84, 66, 93];
    const title = opts.title,
      lines = opts.lines;
    c.setTransform(canvas.width / 1000, 0, 0, canvas.height / 800, 0, 0);
    c.clearRect(0, 0, 1000, 800);
    c.save();
    const box = (x, y, w, h, r, f) => {
      c.fillStyle = f;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    };
    const dot = (x, y, r, f) => {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = f;
      c.fill();
    };
    const line = (x, y, u, v, f, w = 5) => {
      c.strokeStyle = f;
      c.lineWidth = w;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    };
    const txt = (
      s,
      x,
      y,
      z = 40,
      f = ink,
      align = "left",
      width = 800,
      font = "Arial",
      weight = 700,
    ) => {
      c.font = weight + " " + z + "px " + font;
      c.textAlign = align;
      c.textBaseline = "middle";
      c.fillStyle = f;
      c.fillText(String(s), x, y, width);
    };
    const center = (s, y, size = 42, color = ink) =>
      txt(s, 500, y, size, color, "center", 770);
    function panel(x, y, w, h, r = 32, f = white) {
      c.save();
      c.shadowBlur = 38;
      c.shadowOffsetY = 20;
      c.shadowColor = "#11141e42";
      box(x, y, w, h, r, f);
      c.restore();
    }
    function pointer(x, y) {
      c.save();
      c.translate(x, y);
      c.scale(1 - 0.22 * Math.sin(Math.PI * phase(0.55, 0.67)), 1);
      c.beginPath();
      c.moveTo(0, 0);
      for (let a of [
        [10, 69],
        [25, 52],
        [39, 83],
        [55, 76],
        [40, 46],
        [64, 46],
      ])
        c.lineTo(...a);
      c.closePath();
      c.strokeStyle = white;
      c.lineWidth = 6;
      c.stroke();
      c.fillStyle = ink;
      c.fill();
      c.restore();
    }
    function windowBox(dark = false) {
      panel(62, 135, 876, 530, 32, dark ? ink : white);
      for (let i = 0; i < 3; i++)
        dot(110 + i * 30, 182, 9, [accent, "#abb0bc", "#d4d8df"][i]);
      line(64, 225, 936, 225, dark ? "#343942" : "#ebedf1", 3);
      txt(
        title || kind.toUpperCase(),
        500,
        182,
        26,
        dark ? white : muted,
        "center",
        550,
        "Menlo",
      );
    }
    function typed(s, a, b) {
      return s.slice(0, Math.ceil(s.length * phase(a, b)));
    }
    const scale = 0.875 + 0.125 * ease(0, 0.18);
    c.translate(500, 400 + 38 * (1 - ease(0, 0.2)));
    c.scale(scale, scale);
    c.translate(-500, -400);
    if (mono) c.filter = "grayscale(1)";
    function site(x, y, w, h, mobile = false, old = false) {
      c.save();
      c.beginPath();
      c.roundRect(x, y, w, h, 12);
      c.clip();
      box(x, y, w, h, 0, old ? "#e2e4e7" : white);
      const im = old
        ? opts.beforeImage
        : mobile && opts.mobileImage
          ? opts.mobileImage
          : opts.image;
      if (im?.naturalWidth) {
        const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
        c.drawImage(
          im,
          x + (w - k * im.naturalWidth) / 2,
          y - (im.naturalHeight * k - h) * phase(0.1, 0.9),
          im.naturalWidth * k,
          im.naturalHeight * k,
        );
      } else {
        const u = w / 800,
          v = h / 440;
        c.translate(x, y);
        c.scale(u, mobile ? u : v);
        const brand = old ? muted : accent;
        dot(62, 50, 16, brand);
        txt("Studio", 94, 50, 32);
        for (let i = 0; i < 3; i++) box(475 + 94 * i, 43, 68, 12, 5, "#c7cbd3");
        if (mobile) c.translate(0, 140);
        txt(title || "Orbit", 40, 173, 92, ink, "left", 420);
        txt(opts.subtitle || "Design systems", 43, 252, 34, muted, "left", 415);
        box(45, 315, 202, 64, 32, brand);
        txt(opts.cta || "Explore", 146, 348, 27, white, "center", 175);
        if (mobile) {
          c.translate(-530, 420);
          c.scale(1.5, 1.5);
        }
        if (old) box(493, 103, 260, 270, 10, "#bec3cc");
        else
          for (let i = 0; i < 13; i++) {
            c.beginPath();
            c.ellipse(622, 245, 132, 45 + i * 2, i * 0.14 + p * 0.7, 0, 6.29);
            c.strokeStyle = brand;
            c.lineWidth = 6;
            c.stroke();
          }
      }
      c.restore();
    }
    function device(type, x, y, w, h) {
      const k = type === "phone",
        r = k ? 54 : 24;
      if (type === "monitor") {
        box(x + w * 0.43, y + h - 10, w * 0.14, 82, 8, muted);
        box(x + w * 0.29, y + h + 57, w * 0.42, 16, 8, ink);
      }
      panel(x - 4, y - 4, w + 8, h + 8, r + 3, "#979da7");
      box(x, y, w, h, r, ink);
      site(x + 16, y + 16, w - 32, h - 32, k);
      if (k) box(x + w * 0.34, y + 25, w * 0.32, 23, 13, ink);
      if (type === "laptop") {
        box(x - 53, y + h - 5, w + 106, 26, 13, "#bbc0ca");
        box(x + w * 0.4, y + h - 5, w * 0.2, 10, 5, muted);
      }
    }
    if (["phone", "tablet", "monitor", "laptop", "responsive"].includes(kind)) {
      if (kind === "phone") device("phone", 327, 48, 346, 704);
      else if (kind === "tablet") device("tablet", 222, 55, 556, 690);
      else if (kind === "responsive") {
        device("laptop", 106 - 28 * ease(0.2, 0.6), 169, 729, 440);
        device("phone", 683, 259 + 200 * (1 - ease(0.25, 0.6)), 224, 459);
      } else device(kind, 112, kind === "monitor" ? 124 : 163, 776, 453);
    } else if (["browser", "redesign"].includes(kind)) {
      windowBox();
      site(78, 235, 844, 411, false, kind === "redesign");
      if (kind === "redesign") {
        const x = 84 + 830 * phase(0.12, 0.84);
        c.save();
        c.beginPath();
        c.rect(75, 228, x - 75, 425);
        c.clip();
        site(78, 235, 844, 411);
        c.restore();
        line(x, 222, x, 660, accent, 6);
        dot(x, 443, 25, accent);
        txt("↔", x, 443, 28, white, "center");
      } else pointer(788 - 528 * ease(0.1, 0.61), 586 - 36 * ease(0.12, 0.64));
    } else if (kind === "shop") {
      windowBox();
      for (let i = 0; i < 3; i++) {
        let x = 111 + i * 272;
        box(x, 265, 230, 224, 22, paper);
        for (let j = 0; j < 6; j++)
          dot(
            x + 115 + 48 * Math.cos(j * 1.047 + p),
            377 + 48 * Math.sin(j * 1.047 + p),
            41,
            i === 1 ? accent : ink,
          );
        txt(
          lines?.[i] || ["Atlas", "Forma", "Nova"][i],
          x,
          534,
          34,
          ink,
          "left",
          225,
        );
        box(x, 574, 228, 48, 20, i === 1 && p > 0.55 ? accent : ink);
        txt(
          i === 1 && p > 0.55 ? "✓" : "＋",
          x + 114,
          598,
          32,
          white,
          "center",
        );
      }
      pointer(810 - 307 * ease(0.1, 0.56), 635 - 40 * ease(0.1, 0.56));
    } else if (["dashboard", "candles"].includes(kind)) {
      windowBox();
      txt(opts.subtitle || "DEMO", 120, 291, 29, muted);
      for (let i = 0; i < 5; i++)
        line(115, 340 + i * 67, 880, 340 + i * 67, "#e6e9ef", 2);
      const step = 740 / values.length;
      values.forEach((v, i) => {
        const x = 132 + step * (i + 0.5),
          h =
            230 *
            clamp(v / 100) *
            ease(
              0.06 + (i * 0.55) / values.length,
              0.38 + (i * 0.55) / values.length,
            );
        if (kind === "dashboard")
          box(
            x - step * 0.32,
            608 - h,
            step * 0.64,
            h,
            9,
            i === values.length - 1 ? accent : ink,
          );
        else {
          const y = 608 - h;
          line(x, y - 38, x, y + 29, ink, 4);
          box(x - 15, y - 22, 30, 40, 3, i % 3 === 1 ? accent : ink);
        }
      });
    } else if (["editor", "terminal", "diff", "files", "chat"].includes(kind)) {
      const dark = kind !== "chat";
      windowBox(dark);
      const sample = {
        editor: [
          "const items = [1, 2, 3]",
          "const total = items",
          "  .reduce((a,b) => a+b, 0)",
          "console.log(total)",
          "// 6",
        ],
        terminal: [
          "$ npm run build",
          "> compiling modules",
          "> bundling assets",
          "✓ build complete",
        ],
        files: [
          "▾  project",
          "   ▾  src",
          "      ├  app.js",
          "      └  style.css",
          "   └  index.html",
        ],
        diff: ["- const tax = 10", "+ const tax = 0.10", "", "  price * tax"],
        chat: [
          "Ringkas fungsi ini",
          "Menjumlahkan semua item.",
          "Contoh input [1, 2, 3]",
          "Hasilnya 6.",
        ],
      };
      const rows = (lines || sample[kind]).slice(0, 6);
      rows.forEach((s, i) => {
        const a = 0.06 + (i * 0.68) / rows.length,
          b = a + 0.62 / rows.length,
          y = 285 + i * 60;
        if (p < a) return;
        const color = s.startsWith("-")
          ? "#ff938c"
          : s.startsWith("+") || s.startsWith("✓")
            ? "#8de7c4"
            : white;
        if (!dark) {
          box(i % 2 ? 102 : 300, y - 25, 591, 51, 24, i % 2 ? paper : ink);
          txt(
            typed(s, a, b),
            i % 2 ? 126 : 326,
            y,
            29,
            i % 2 ? ink : white,
            "left",
            540,
          );
        } else {
          if (
            i ===
            Math.min(
              rows.length - 1,
              Math.floor(((p - 0.06) * rows.length) / 0.68),
            )
          )
            box(83, y - 26, 834, 52, 8, "#323641");
          txt(i + 1, 113, y, 23, "#a6aabb");
          const content = typed(s, a, b) + (p < b ? "▏" : "");
          if (kind === "editor" && content.startsWith("const ")) {
            txt("const", 164, y, 33, "#ffa19b", "left", 120, "Menlo");
            txt(content.slice(6), 284, y, 33, color, "left", 600, "Menlo");
          } else txt(content, 164, y, 33, color, "left", 724, "Menlo");
        }
      });
    } else if (
      ["git", "flow", "api", "database", "cloud", "blockchain"].includes(kind)
    ) {
      const nodes =
        lines ||
        {
          git: ["main", "branch", "merge"],
          api: ["Client", "API", "Server"],
          database: ["Query", "SQL", "Rows"],
          cloud: ["App", "Cloud", "Storage"],
          blockchain: ["Block A", "Block B", "Block C"],
          flow: ["Input", "Process", "Output"],
        }[kind];
      if (kind === "git") {
        line(178, 421, 822, 421, muted, 9);
        dot(500, 421, 14, ink);
      }
      const y = (i) => (kind === "git" && i === 1 ? 224 : 421);
      for (let i = 0; i < 2; i++) {
        const x = 178 + 322 * i;
        line(x, y(i), x + 322, y(i + 1), "#aeb4bd", 9);
        const q = phase(0.09 + i * 0.36, 0.45 + i * 0.36);
        line(x, y(i), x + 322 * q, y(i) + (y(i + 1) - y(i)) * q, accent, 8);
      }
      nodes.slice(0, 3).forEach((s, i) => {
        const x = 178 + 322 * i,
          m = y(i),
          active = p > 0.05 + i * 0.36;
        panel(x - 126, m - 90, 252, 180, 31, active ? ink : white);
        txt(s, x, m + 26, 40, active ? white : ink, "center", 220);
        if (kind === "database" && i === 1) {
          for (let j = 0; j < 3; j++)
            box(x - 30, m - 64 + j * 15, 60, 12, 6, active ? white : muted);
        } else dot(x, m - 41, 13, active ? accent : muted);
      });
      for (let i = 0; i < 2; i++) {
        let q = phase(0.09 + i * 0.36, 0.45 + i * 0.36);
        if (q > 0 && q < 1)
          dot(178 + 322 * (i + q), y(i) + (y(i + 1) - y(i)) * q, 15, accent);
      }
      if (title) center(title, 628, 44);
    } else if (kind === "robot") {
      line(500, 130, 500, 247, ink, 22);
      dot(500, 128, 34, accent);
      panel(183, 212, 634, 422, 123, white);
      box(225, 258, 550, 287, 98, ink);
      const blink = 1 - 0.91 * Math.sin(Math.PI * phase(0.48, 0.61));
      for (let x of [388, 612]) {
        const h = 106 * blink;
        box(x - 32 + 24 * Math.sin(6 * p), 393 - h / 2, 64, h, 32, accent);
      }
      for (let i = 0; i < 5; i++) dot(440 + 30 * i, 591, 7, ink);
    } else if (kind === "gpu") {
      panel(79, 203, 842, 392, 39, ink);
      box(183, 595, 435, 28, 5, "#bc9850");
      for (const x of [290, 710]) {
        dot(x, 399, 172, "#363a46");
        dot(x, 399, 158, "#101114");
        for (let i = 0; i < 12; i++) {
          c.save();
          c.translate(x, 399);
          c.rotate((i * Math.PI) / 6 + p * 5);
          box(-12, 32, 48, 117, 22, "#656c7b");
          c.restore();
        }
        dot(x, 399, 53, ink);
        dot(x, 399, 32, accent);
      }
    } else if (kind === "server") {
      for (let j = 0; j < 3; j++) {
        const y = 151 + j * 168;
        panel(156, y, 688, 144, 25, ink);
        for (let i = 0; i < 15; i++)
          box(198 + i * 22, y + 35, 9, 74, 4, "#474c58");
        for (let i = 0; i < 4; i++)
          dot(
            640 + i * 45,
            y + 72,
            13,
            p > (i + 4 * j) * 0.07 ? accent : muted,
          );
      }
    } else if (kind === "cursor") {
      const x = 680 - 290 * ease(0.08, 0.56),
        y = 524 - 175 * ease(0.08, 0.56);
      c.save();
      c.translate(x, y);
      const q = phase(0.54, 0.94);
      if (q > 0) {
        c.globalAlpha = 1 - q;
        c.beginPath();
        c.arc(0, 0, 48 + 183 * q, 0, Math.PI * 2);
        c.strokeStyle = accent;
        c.lineWidth = 18;
        c.stroke();
        c.globalAlpha = 1;
      }
      c.scale(3, 3);
      pointer(0, 0);
      c.restore();
    } else if (kind === "neural") {
      const nodes = [3, 5, 5, 2].map((n, i) =>
        Array.from({ length: n }, (_, j) => [
          132 + i * 245,
          400 + (j - (n - 1) / 2) * 112,
        ]),
      );
      nodes.slice(1).forEach((layer, i) =>
        layer.forEach(([x, y]) =>
          nodes[i].forEach(([a, b]) => {
            line(a, b, x, y, "#aeb5c1", 3);
            const q = phase(i * 0.28, 0.31 + i * 0.28);
            dot(a + (x - a) * q, b + (y - b) * q, 9, accent);
          }),
        ),
      );
      nodes.forEach((layer, i) =>
        layer.forEach(([x, y]) => {
          dot(x, y, 32, ink);
          dot(x, y, p > i * 0.28 ? 18 : 9, p > i * 0.28 ? accent : white);
        }),
      );
    } else if (kind === "chip") {
      for (let j = 0; j < 4; j++) {
        c.save();
        c.translate(500, 400);
        c.rotate((j * Math.PI) / 2);
        for (let i = -4; i <= 4; i++) {
          const x = i * 42;
          line(x, 202, x, 296, muted, 13);
          dot(x, 222 + 64 * ((p * 2 + i * 0.11 + 2) % 1), 7, accent);
        }
        c.restore();
      }
      panel(280, 180, 440, 440, 48, ink);
      box(300, 200, 400, 400, 32, "#383d47");
      box(318, 218, 364, 364, 26, ink);
      center(title || "AI", 400, 154, white);
      dot(359, 262, 12, accent);
    } else if (kind === "quote" || kind === "waveform") {
      panel(58, 166, 884, 468, 42, ink);
      if (kind === "quote") {
        txt("“", 117, 282, 145, accent);
        (lines || ["Ide dimulai dari", "satu pertanyaan."])
          .slice(0, 3)
          .forEach((s, i) =>
            center(
              typed(s, 0.04 + i * 0.21, 0.32 + i * 0.21),
              327 + i * 72,
              61,
              white,
            ),
          );
        center(title || "PODCAST", 566, 26, "#bfc3cc");
      } else {
        for (let i = 0; i < 74; i++) {
          const h =
            (18 + Math.abs(Math.sin(i * 0.41 + p * 9)) * 107) *
            (0.7 + 0.3 * Math.cos(i * 0.27));
          line(
            136 + 10 * i,
            378 - h,
            136 + 10 * i,
            378 + h,
            i < 74 * p ? accent : white,
            6,
          );
        }
        center(title || "ON AIR", 550, 37, white);
      }
    } else if (["bitcoin", "ethereum"].includes(kind)) {
      c.save();
      c.translate(500, 400);
      c.scale(0.18 + 0.82 * ease(0.01, 0.57), 1);
      c.rotate(-0.18 + 0.25 * p);
      for (let i = 13; i >= 0; i--) dot(i, 0, 261, i === 0 ? ink : muted);
      for (let i = 0; i < 60; i++) {
        const a = (i * Math.PI) / 30;
        line(
          222 * Math.cos(a),
          222 * Math.sin(a),
          237 * Math.cos(a),
          237 * Math.sin(a),
          i % 5 ? muted : accent,
          5,
        );
      }
      if (kind === "bitcoin") {
        for (let x of [-40, 19]) line(x, -161, x, 161, white, 14);
        txt("B", 0, 15, 376, white, "center");
      } else {
        for (const [pts, f] of [
          [
            [
              [0, -166],
              [-106, 8],
              [0, 68],
            ],
            white,
          ],
          [
            [
              [0, -166],
              [106, 8],
              [0, 68],
            ],
            "#acb6cf",
          ],
          [
            [
              [-106, 29],
              [0, 168],
              [0, 92],
            ],
            "#b2b9c9",
          ],
          [
            [
              [106, 29],
              [0, 168],
              [0, 92],
            ],
            white,
          ],
        ]) {
          c.beginPath();
          pts.forEach(([x, y]) => c.lineTo(x, y));
          c.fillStyle = f;
          c.fill();
        }
      }
      c.restore();
    } else if (kind === "wallet") {
      panel(150, 192, 700, 425, 58, ink);
      const y = 220 - 109 * ease(0.1, 0.65);
      box(201, y, 596, 290, 32, accent);
      txt(title || "Wallet", 250, y + 64, 52, white);
      box(150, 289, 700, 340, 54, "#252934");
      box(650, 363, 228, 129, 34, ink);
      dot(707, 428, 22, white);
      txt(opts.subtitle || "DEMO", 206, 561, 34, white);
    } else if (kind === "shield") {
      panel(355, 257, 290, 234, 80, ink);
      c.beginPath();
      c.moveTo(500, 98);
      c.lineTo(742, 186);
      c.quadraticCurveTo(766, 520, 500, 675);
      c.quadraticCurveTo(234, 520, 258, 186);
      c.closePath();
      c.fillStyle = ink;
      c.fill();
      const q = ease(0.12, 0.44),
        r = ease(0.43, 0.86);
      line(381, 370, 381 + 85 * q, 370 + 85 * q, white, 39);
      line(466, 455, 466 + 163 * r, 455 - 175 * r, accent, 39);
    } else if (kind === "fingerprint") {
      panel(229, 89, 542, 622, 66, ink);
      for (let i = 0; i < 11; i++) {
        c.beginPath();
        c.ellipse(
          500,
          394,
          25 + 16 * i,
          51 + 18 * i,
          -0.15,
          1.3 + i * 0.28,
          1.3 + i * 0.28 + 5.5 * ease(0, 0.63),
        );
        c.strokeStyle = white;
        c.lineWidth = 8;
        c.stroke();
      }
      line(282, 183 + p * 428, 718, 183 + p * 428, accent, 12);
    } else if (kind === "encryption") {
      const t = (title || "PRIVATE").slice(0, 15),
        q = ease(0.1, 0.8);
      panel(69, 270, 862, 260, 40, ink);
      center(
        [...t].map((v, i) => (i < t.length * q ? "●" : v)).join(" "),
        400,
        65,
        white,
      );
      box(120, 484, 755 * q, 8, 4, accent);
    } else if (kind === "search") {
      panel(85, 307, 830, 186, 93);
      dot(181, 394, 32, ink);
      dot(181, 394, 24, white);
      line(204, 417, 227, 440, ink, 10);
      txt(
        typed(title || "Web development", 0.05, 0.79) + "|",
        261,
        402,
        47,
        ink,
        "left",
        584,
      );
    } else if (kind === "button") {
      const click = p > 0.56;
      panel(224, 314, 552, 172, 86, click ? ink : accent);
      center(
        click ? opts.subtitle || "✓" : title || "Lihat demo",
        400,
        57,
        white,
      );
      pointer(790 - 211 * ease(0.05, 0.56), 576 - 124 * ease(0.05, 0.56));
    } else if (kind === "progress") {
      panel(96, 276, 808, 248);
      center(title || "Loading", 360, 45);
      box(167, 431, 666, 30, 15, paper);
      box(167, 431, 666 * ease(0.03, 0.91), 30, 15, accent);
    } else {
      const y = 278 + 42 * (1 - ease(0, 0.28)),
        warn = kind === "alert";
      panel(72, y, 856, 224, 35);
      dot(178, y + 112, 57, warn ? accent : ink);
      txt(warn ? "!" : "✓", 178, y + 116, 67, white, "center");
      txt(
        title || (warn ? "Security alert" : "Update ready"),
        274,
        y + 85,
        47,
        ink,
        "left",
        613,
      );
      txt(
        opts.subtitle || (warn ? "Check permissions" : "Review changes"),
        274,
        y + 149,
        35,
        muted,
        "left",
        601,
      );
    }
    c.restore();
  }
  function mount(parent, o) {
    const canvas = document.createElement("canvas");
    canvas.width = 1250;
    canvas.height = 1000;
    const width = o.width || 950;
    Object.assign(canvas.style, {
      position: "absolute",
      width: width + "px",
      height: width * 0.8 + "px",
      left: (o.x || 540) - width / 2 + "px",
      top: (o.y || 960) - width * 0.4 + "px",
      pointerEvents: "none",
      filter: o.theme === "graphite" ? "grayscale(1)" : "none",
    });
    parent.append(canvas);
    o = { ...o };
    for (const [key, prop] of [
      ["src", "image"],
      ["mobileSrc", "mobileImage"],
      ["beforeSrc", "beforeImage"],
    ]) {
      if (!o[key]) continue;
      const img = new Image();
      o[prop] = img;
      img.onload = () => draw(canvas, o.kind, last, o);
      img.onerror = () => console.error("Missing local mockup", o[key]);
      img.src = o[key];
    }
    let last = 0;
    return (p) => {
      last = clamp(p);
      draw(canvas, o.kind, last, o);
    };
  }
  globalThis.TechKit = { draw, mount, kinds, groups };
})();
