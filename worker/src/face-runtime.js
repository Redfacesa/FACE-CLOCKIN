/** Shared Clok It face runtime: model preload + camera warm-up (Phase 1 speed). */

export const FACE_API_URL =
  "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.esm.js";
export const FACE_MODEL_URL =
  "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model";

/**
 * Inline bootstrap installed once per page. Safe to emit from kiosk + enroll UIs.
 * Exposes window.__clokItFace for preload / warm / take / release.
 */
export function faceRuntimeBootstrap() {
  return `(function () {
  if (window.__clokItFace) return;
  var API = ${JSON.stringify(FACE_API_URL)};
  var MODEL = ${JSON.stringify(FACE_MODEL_URL)};
  var VIDEO = { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } };
  window.__clokItFace = {
    _models: null,
    _camera: null,
    stream: null,
    ensureModels: function () {
      if (this._models) return this._models;
      var self = this;
      this._models = import(API).then(function (faceapi) {
        window.__tryFaceApi = faceapi;
        if (faceapi.nets.faceRecognitionNet.params) return faceapi;
        return Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL),
        ]).then(function () { return faceapi; });
      }).catch(function (error) {
        self._models = null;
        throw error;
      });
      return this._models;
    },
    warmCamera: function () {
      if (this.stream && this.stream.active) return Promise.resolve(this.stream);
      if (this._camera) return this._camera;
      var self = this;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return Promise.reject(new Error("Camera unavailable."));
      }
      this._camera = navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: false }).then(function (stream) {
        self.stream = stream;
        self._camera = null;
        return stream;
      }).catch(function (error) {
        self._camera = null;
        throw error;
      });
      return this._camera;
    },
    takeCamera: async function () {
      if (this.stream && this.stream.active) {
        var warmed = this.stream;
        this.stream = null;
        return warmed;
      }
      if (this._camera) {
        var pending = await this._camera;
        this.stream = null;
        return pending;
      }
      return navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: false });
    },
    releaseCamera: function () {
      try {
        if (this.stream) this.stream.getTracks().forEach(function (track) { track.stop(); });
      } catch (_) {}
      this.stream = null;
      this._camera = null;
    },
  };
})();`;
}
