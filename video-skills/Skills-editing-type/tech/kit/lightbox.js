import "./tech.js";
import { each, cue, scene, faceReturn } from "../lightbox.js";
export function techScene({
  s,
  e,
  kind,
  ground = "spot",
  gopt = { shadow: "window" },
  inn = "circle",
  out = "blur",
  ...props
}) {
  if (!(e > s)) throw Error("Invalid techScene times");
  const layer = scene({ s, e, ground, gopt, inn, out });
  const seek = TechKit.mount(layer, { kind, ...props });
  each((t) => {
    if (t >= s && t <= e + 0.3) seek((t - s) / (e - s));
  });
  cue(s + 0.19, "click", -4);
  if (out === "blur") faceReturn(e);
  return layer;
}
