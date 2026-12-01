/** Phase 1/9 latency bench: synthetic 128-D gallery sizes with fail gates. Run: node scripts/face-bench.mjs */
import { classifyFace } from "../src/clock.js";

/** Soft engineering gates (ms). Fail CI if a size exceeds its limit. */
const GATES = {
  100: 25,
  1000: 80,
  5000: 250,
};

function vector(seed) {
  return Array.from({ length: 128 }, (_, index) => Math.sin((seed + 1) * (index + 1) * 0.017) * 0.35);
}

function buildGallery(size) {
  return Array.from({ length: size }, (_, index) => ({
    employeeId: `e${Math.floor(index / 5)}`,
    descriptor: vector(index),
  }));
}

function timed(label, gallery, probe) {
  const started = performance.now();
  const verdict = classifyFace(probe, gallery);
  const ms = performance.now() - started;
  const limit = GATES[gallery.length];
  const pass = limit == null || ms <= limit;
  console.log(JSON.stringify({
    label,
    gallery: gallery.length,
    employees: new Set(gallery.map((row) => row.employeeId)).size,
    ms: Number(ms.toFixed(3)),
    limitMs: limit ?? null,
    pass,
    status: verdict.status,
  }));
  return pass;
}

const probe = vector(0);
let ok = true;
for (const size of [100, 1_000, 5_000]) {
  if (!timed(`gallery_${size}`, buildGallery(size), probe)) ok = false;
}
if (!ok) {
  console.error(JSON.stringify({ event: "face_bench_failed", message: "One or more gallery sizes exceeded latency gates." }));
  process.exit(1);
}
