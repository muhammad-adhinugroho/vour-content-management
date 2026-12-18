import { techScene } from "./tech/lightbox.js";
import { text, label, start } from "./lightbox.js";
export function edit() {
  const a = techScene({
    kind: "responsive",
    s: 0,
    e: 3.3,
    out: "none",
    title: "Orbit",
  });
  text(a, "Satu desain", { cls: "it", y: 412, size: 110, t: 0.14 });
  label(a, "dua layar", { y: 1480, size: 95, t: 0.75 });
  const b = techScene({
    kind: "dashboard",
    s: 3,
    e: 6,
    inn: "white",
    out: "none",
    title: "ANALYTICS",
    values: [10, 39, 28, 59, 32, 78, 60, 86],
  });
  text(b, "Contoh dashboard", { cls: "bd", size: 85, y: 432, t: 3.22 });
  label(b, "Data simulasi", { y: 1430, size: 84, t: 3.72 });
  start();
}
