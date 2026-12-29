import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { FACE_API_URL, FACE_ASSET_FILES, FACE_ASSET_ROOT, FACE_MODEL_URL, faceAssetFile } from "./face-assets.js";
import { faceRuntimeBootstrap } from "./face-runtime.js";
import { faceCapture } from "./faceui.js";
import { kioskPage } from "./page.js";

test("face assets are versioned on Clok It's origin", () => {
  assert.equal(FACE_ASSET_ROOT, "/assets/face/1.7.15");
  assert.equal(FACE_API_URL, "/assets/face/1.7.15/face-api.esm.js");
  assert.equal(FACE_MODEL_URL, "/assets/face/1.7.15/model");
  assert.equal(Object.keys(FACE_ASSET_FILES).length, 7);
  assert.equal(faceAssetFile("/assets/face/1.7.15/model/face_recognition_model.bin")?.file, "model/face_recognition_model.bin");
  assert.equal(faceAssetFile("/assets/face/1.7.15/../secret"), null);
  assert.equal(faceAssetFile("https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.esm.js"), null);
});

test("runtime loads models from the local origin and verifies assets first", () => {
  const boot = faceRuntimeBootstrap();
  assert.match(boot, /\/assets\/face\/1\.7\.15\/face-api\.esm\.js/);
  assert.match(boot, /\/assets\/face\/1\.7\.15\/model/);
  assert.doesNotMatch(boot, /cdn\.jsdelivr\.net/);
  assert.match(boot, /verifyAssets/);
  assert.match(boot, /profileBackend/);
  assert.match(boot, /holdCamera/);
});

test("clocking tracks with landmarks only and extracts one descriptor from the selected frame", () => {
  const html = faceCapture({
    heading: "Scan your face",
    detail: "Look at the camera.",
    mode: "identify",
    postUrl: "/api/identify",
  });
  assert.match(html, /detectAllFaces\(video, options\)\.withFaceLandmarks\(\)/);
  assert.doesNotMatch(html, /withFaceLandmarks\(\)\.withFaceDescriptors\(\)/);
  assert.match(html, /descriptorFromTrackedFace/);
  assert.match(html, /extractFaces/);
  assert.match(html, /computeFaceDescriptor/);
  assert.match(html, /#ff5a5a/);
  assert.match(html, /#3ddc84/);
  assert.match(html, /window\.__stopFace = \(\) => stop\(false\)/);
  assert.match(html, /window\.__releaseFace = \(\) => stop\(true\)/);
});

test("kiosk keeps the current clocking order and sends attendance idempotency keys", () => {
  const html = kioskPage("demo-station");
  assert.match(html, /Are you clocking in or clocking out\?/);
  assert.match(html, /Choose how to clock in/);
  assert.match(html, /clientEventId: newAttemptId\(\)/);
  assert.match(html, /armCameraPrivacy/);
  assert.match(html, /Face ready/);
  const source = readFileSync(new URL("./page.js", import.meta.url), "utf8");
  assert.doesNotMatch(source, /warmCamera/);
  assert.match(source, /faceTicket/);
  assert.match(source, /\/api\/identify/);
  assert.match(source, /\/api\/clock/);
});
