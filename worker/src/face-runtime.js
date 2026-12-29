/** Shared Clok It face runtime: origin-hosted models, backend profiling, camera hold. */

import { FACE_API_URL, FACE_API_VERSION, FACE_ASSET_FILES, FACE_ASSET_ROOT, FACE_MODEL_URL } from "./face-assets.js";

export { FACE_API_URL, FACE_API_VERSION, FACE_MODEL_URL };

const REQUIRED_ASSETS = Object.keys(FACE_ASSET_FILES).map((file) => `${FACE_ASSET_ROOT}/${file}`);

/**
 * Inline bootstrap installed once per page. Safe to emit from kiosk + enroll UIs.
 * Exposes window.__clokItFace for preload / warm / take / hold / release.
 */
export function faceRuntimeBootstrap() {
  return `(function () {
  if (window.__clokItFace) return;
  var API = ${JSON.stringify(FACE_API_URL)};
  var MODEL = ${JSON.stringify(FACE_MODEL_URL)};
  var ASSETS = ${JSON.stringify(REQUIRED_ASSETS)};
  var VIDEO = { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } };
  var BACKEND_KEY = "clokit.tf.backend.v1";
  window.__clokItFace = {
    _models: null,
    _camera: null,
    stream: null,
    metrics: { version: ${JSON.stringify(FACE_API_VERSION)}, backend: null, modelsReadyMs: null, backendMs: null },
    verifyAssets: function () {
      return Promise.all(ASSETS.map(function (url) {
        return fetch(url, { method: "HEAD", cache: "force-cache" }).then(function (response) {
          if (!response.ok) throw new Error("Face model failed to load: " + url);
          return true;
        });
      }));
    },
    profileBackend: function (tf) {
      var self = this;
      if (!tf || typeof tf.setBackend !== "function") return Promise.resolve("cpu");
      var cached = null;
      try { cached = sessionStorage.getItem(BACKEND_KEY); } catch (_) {}
      var candidates = cached ? [cached, "webgl", "wasm", "cpu"] : ["webgl", "wasm", "cpu"];
      var seen = {};
      candidates = candidates.filter(function (name) {
        if (seen[name]) return false;
        seen[name] = true;
        return true;
      });
      var best = null;
      function bench(name) {
        var started = performance.now();
        return Promise.resolve(tf.setBackend(name)).then(function (ok) {
          if (ok === false) throw new Error(name + " unavailable");
          return tf.ready();
        }).then(function () {
          tf.tidy(function () { tf.matMul(tf.ones([48, 48]), tf.ones([48, 48])); });
          var ms = performance.now() - started;
          if (!best || ms < best.ms) best = { name: name, ms: ms };
        }).catch(function () {});
      }
      return candidates.reduce(function (chain, name) {
        return chain.then(function () { return bench(name); });
      }, Promise.resolve()).then(function () {
        var chosen = (best && best.name) || "cpu";
        return Promise.resolve(tf.setBackend(chosen)).then(function () { return tf.ready(); }).then(function () {
          tf.__clokItReady = true;
          self.metrics.backend = chosen;
          self.metrics.backendMs = best ? Math.round(best.ms) : null;
          try { sessionStorage.setItem(BACKEND_KEY, chosen); } catch (_) {}
          return chosen;
        });
      });
    },
    ensureTensorFlow: function (faceapi) {
      var tf = faceapi && faceapi.tf;
      if (!tf || typeof tf.ready !== "function") return Promise.resolve();
      if (tf.__clokItReady) return Promise.resolve();
      return this.profileBackend(tf).catch(function (error) {
        this._tfError = error;
        throw error;
      }.bind(this));
    },
    modelsLoaded: function (faceapi) {
      return Boolean(
        faceapi &&
        faceapi.nets &&
        faceapi.nets.tinyFaceDetector && faceapi.nets.tinyFaceDetector.params &&
        faceapi.nets.faceLandmark68Net && faceapi.nets.faceLandmark68Net.params &&
        faceapi.nets.faceRecognitionNet && faceapi.nets.faceRecognitionNet.params
      );
    },
    warmInference: function (faceapi) {
      try {
        var canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 120;
        var options = new faceapi.TinyFaceDetectorOptions({ inputSize: 160, scoreThreshold: 0.45 });
        return faceapi.detectAllFaces(canvas, options).withFaceLandmarks().then(function () { return faceapi; }).catch(function () { return faceapi; });
      } catch (_) {
        return Promise.resolve(faceapi);
      }
    },
    ensureModels: function () {
      if (this._models) return this._models;
      var self = this;
      var started = performance.now();
      this._models = this.verifyAssets().then(function () {
        return import(API);
      }).then(function (faceapi) {
        window.__tryFaceApi = faceapi;
        return self.ensureTensorFlow(faceapi).then(function () {
          if (self.modelsLoaded(faceapi)) return faceapi;
          return Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODEL),
            faceapi.nets.faceLandmark68Net.loadFromUri(MODEL),
            faceapi.nets.faceRecognitionNet.loadFromUri(MODEL),
          ]).then(function () {
            if (!self.modelsLoaded(faceapi)) throw new Error("Face models did not finish loading.");
            return faceapi;
          });
        });
      }).then(function (faceapi) {
        return self.warmInference(faceapi);
      }).then(function (faceapi) {
        self.metrics.modelsReadyMs = Math.round(performance.now() - started);
        try { console.log(JSON.stringify({ event: "face_runtime_ready", ...self.metrics })); } catch (_) {}
        return faceapi;
      }).catch(function (error) {
        self._models = null;
        throw error;
      });
      return this._models;
    },
    cameraActive: function () {
      return Boolean(this.stream && this.stream.active);
    },
    warmCamera: function () {
      if (this.cameraActive()) return Promise.resolve(this.stream);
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
    takeCamera: function () {
      return this.warmCamera();
    },
    holdCamera: function (stream) {
      if (stream) this.stream = stream;
      return this.stream;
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
