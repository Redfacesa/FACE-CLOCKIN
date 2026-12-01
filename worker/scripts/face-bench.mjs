/** Phase 1 latency bench: synthetic 128-D gallery sizes. Run: node scripts/face-bench.mjs */
import { classifyFace } from "../src/clock.js";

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
  console.log(JSON.stringify({ label, gallery: gallery.length, employees: new Set(gallery.map((row) => row.employeeId)).size, ms: Number(ms.toFixed(3)), status: verdict.status }));
}

const probe = vector(0);
for (const size of [100, 1_000, 5_000]) {
  timed(`gallery_${size}`, buildGallery(size), probe);
}
