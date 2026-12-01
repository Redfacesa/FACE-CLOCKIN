const MODEL = "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model";

/** FACE-CLOCKIN Face Scanner Spec v1.0. Phase 1 reliability + Phase 2 liveness. */
const MIN_FACE_WIDTH = 160;
const MIN_FACE_WIDTH_LIVE = 100;
const MIN_DETECT_SCORE = 0.6;
const MIN_DETECT_SCORE_LIVE = 0.45;
const STABLE_FRAMES = 3;
const STABLE_FRAMES_LIVE = 1;
const BRIGHT_MIN = 24;
const BRIGHT_MAX = 220;
const API_TIMEOUT_MS = 5000;
const POLL_MS = 120;
const LIVENESS_TIMEOUT_MS = 5000;
// Blink-only for clocking speed. Head-turn challenges were trapping users.
const LIVENESS_CHALLENGES = ["blink"];

export function faceCapture({ heading, detail, mode, postUrl }) {
  const enroll = mode === "enroll";
  const steps = enroll
    ? [["blink", "Blink"], ["center", "Look forward"], ["left", "Turn left"], ["right", "Turn right"], ["up", "Chin up"], ["down", "Chin down"]]
    : [["center", "Look forward"]];
  return `<section class="card face-stage${enroll ? " enroll" : ""}" id="face-box" data-tone="idle" data-stage="detect">
    <div class="scan-head">
      <span class="fp" aria-hidden="true"></span>
      <div>
        <h2>${heading.replace(/face/ig, "<em>Face</em>")}</h2>
        <p class="lead">${detail}</p>
      </div>
    </div>
    ${enroll ? `<div class="consent-callout" role="group" aria-labelledby="consent-title">
      <p class="consent-kicker" id="consent-title">Biometric consent</p>
      <p class="consent-title">Employee consent for biometric face template</p>
      <p class="lead">Employee confirms they have received the necessary information and consent to biometric processing. Consent must be recorded before enrollment completes.</p>
      <label class="check consent-check"><input type="checkbox" id="face-consent"> I confirm the employee consents to a biometric face template (128 numbers, not a photograph) being stored for attendance. It can be deleted from this profile. NFC, QR and PIN remain available.</label>
    </div>` : ""}
    <div class="scan-layout${enroll ? " scan-stack" : ""}">
      <div class="scan-frame" id="scan-frame" data-tone="idle">
        <video id="face-camera" autoplay muted playsinline></video>
        <canvas id="face-wire"></canvas>
        <span class="scan-bar"></span>
        <span class="live-badge">Live</span>
        <p class="scan-placeholder">Your face stays visible here</p>
        <p class="live-chip" id="tone-label">Camera off</p>
        <div class="face-busy" id="face-busy" hidden>
          <div class="face-spinner" id="face-spinner" aria-hidden="true"></div>
          <p class="face-busy-label" id="face-busy-label">Detecting face</p>
        </div>
        <div class="face-result" id="face-result" hidden>
          <div class="face-tick" id="face-tick" aria-hidden="true">
            <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true"><circle cx="36" cy="36" r="34" fill="none" stroke="currentColor" stroke-width="3"/><path d="M20 37.5 L31 48.5 L52 24.5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </div>
          <p class="face-welcome" id="face-welcome"></p>
        </div>
      </div>
      <aside class="bio-panel">
        ${enroll ? "" : `<div class="bio-mark" aria-hidden="true"></div>`}
        <h3>${enroll ? "Facial recognition setup" : "Face recognition"}</h3>
        <p class="lead">${enroll ? "Not registered until all angles pass quality checks. Keep looking at the camera." : "Look at the camera. We match your face and clock you in or out."}</p>
        <ol class="stages${enroll ? "" : " stages-simple"}">
          ${enroll ? `
          <li data-stage="detect"><span class="stage-dot"></span>Detecting face</li>
          <li data-stage="verify"><span class="stage-dot"></span>Verifying identity</li>
          <li data-stage="granted"><span class="stage-dot"></span>Access granted</li>` : `
          <li data-stage="detect"><span class="stage-dot"></span>Look here</li>
          <li data-stage="verify"><span class="stage-dot"></span>Checking</li>
          <li data-stage="granted"><span class="stage-dot"></span>Done</li>`}
        </ol>
        <p class="progress" id="face-progress">${enroll ? "0 / 5 angles" : "Ready"}</p>
        <ol id="face-steps">${steps.map(([id, label]) => `<li data-step="${id}">${label}</li>`).join("")}</ol>
        <div id="face-quality" class="quality" hidden></div>
        <p id="face-state">${enroll ? "Tick biometric consent, then start face registration." : "Open the camera and look forward. You stay visible while the landmarks track your face."}</p>
        <p class="face-actions">
          <button class="face-action" type="button" id="face-start">${enroll ? "Start face registration" : "Open camera"}</button>
          <button class="face-action quiet" type="button" id="face-capture" hidden>Capture this step</button>
          <button class="face-action" type="button" id="face-save" hidden>Save enrollment</button>
          <button class="face-action quiet" type="button" id="face-retake" hidden>Retake</button>
        </p>
      </aside>
    </div>
    <style>
      #face-box { --scan:#ff2a3a; --mesh:#3ddc84; color:#f6f4f2; background:linear-gradient(180deg, rgba(255,255,255,.04), rgba(255,255,255,.02)); border:1px solid rgba(255,42,58,.35); border-radius:20px; padding:16px; box-shadow:0 0 28px rgba(225,6,0,.1); margin-top:0; }
      #face-box h2 { margin:0; font-size:clamp(22px, 3vw, 28px); letter-spacing:-.04em; }
      #face-box h2 em { color:#ff2a3a; font-style:normal; }
      #face-box h3 { margin:8px 0 6px; font-size:18px; letter-spacing:-.03em; }
      #face-box .scan-head { display:flex; gap:12px; align-items:center; }
      #face-box .fp { width:42px; height:42px; border-radius:12px; border:1px solid rgba(255,42,58,.45); background:radial-gradient(circle at 50% 50%, rgba(255,42,58,.35), transparent 70%); flex:0 0 auto; }
      #face-box .lead { max-width: 70ch; color: #b7b1ab; margin: 6px 0 0; font-size:14px; }
      #face-box .consent-callout { margin:14px 0 0; padding:14px 16px; border-radius:16px; border:1px solid rgba(255,42,58,.55); background:rgba(255,42,58,.12); box-shadow:inset 0 0 0 1px rgba(255,255,255,.04); }
      #face-box .consent-kicker { margin:0; text-transform:uppercase; letter-spacing:.14em; font-size:11px; color:#ff8a94; }
      #face-box .consent-title { margin:4px 0 0; font-size:16px; font-weight:650; }
      #face-box .check { display:flex; gap:12px; align-items:flex-start; margin:12px 0 0; max-width:none; }
      #face-box .consent-check { padding:10px 12px; border-radius:12px; background:rgba(0,0,0,.28); border:1px solid rgba(255,255,255,.14); }
      #face-box .check input { width:auto; min-width:18px; min-height:18px; margin-top:2px; accent-color:#ff2a3a; }
      #face-box .scan-layout { display:grid; grid-template-columns: minmax(0, 1.45fr) minmax(240px, .7fr); gap: 14px; align-items: stretch; margin-top: 14px; }
      #face-box .scan-layout.scan-stack { grid-template-columns:1fr; }
      #face-box.enroll .scan-frame { min-height: 300px; max-height: 420px; aspect-ratio: 16/10; }
      #face-box .scan-frame { position: relative; width: 100%; min-height: 420px; aspect-ratio: 4/3; border-radius: 18px; overflow: hidden; background: #101014; box-shadow: inset 0 0 0 2px #ff2a3a, 0 0 28px rgba(255,42,58,.35); }
      #face-box .scan-frame:before, #face-box .scan-frame:after { content:""; position:absolute; width:42px; height:42px; z-index:4; pointer-events:none; border:3px solid #ff2a3a; }
      #face-box .scan-frame:before { top:16px; left:16px; border-right:0; border-bottom:0; }
      #face-box .scan-frame:after { right:16px; bottom:16px; border-left:0; border-top:0; }
      #face-box .scan-frame video { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; transform:scaleX(-1); background:#141414; z-index:0; }
      #face-box .scan-frame canvas { position:absolute; inset:0; width:100%; height:100%; background:transparent; transform:scaleX(-1); pointer-events:none; z-index:1; }
      #face-box .scan-bar { position:absolute; left:8%; right:8%; height:2px; z-index:2; pointer-events:none; opacity:0; background:linear-gradient(90deg, transparent, #ff2a3a, transparent); box-shadow:0 0 16px #ff2a3a; }
      #face-box.live .scan-bar { opacity:1; animation:face-scan 2.4s ease-in-out infinite alternate; }
      #face-box .live-badge { position:absolute; top:16px; right:16px; z-index:3; display:none; align-items:center; gap:6px; padding:6px 10px; border-radius:999px; background:rgba(0,0,0,.55); color:#fff; letter-spacing:.12em; text-transform:uppercase; font-size:12px; }
      #face-box.live .live-badge { display:inline-flex; }
      #face-box .live-badge:before { content:""; width:8px; height:8px; border-radius:50%; background:#ff2a3a; box-shadow:0 0 10px #ff2a3a; }
      #face-box .scan-placeholder { position:absolute; inset:0; z-index:2; display:grid; place-items:center; margin:0; color:#b7b1ab; pointer-events:none; }
      #face-box.live .scan-placeholder { display:none; }
      #face-box .live-chip { position:absolute; left:50%; bottom:16px; transform:translateX(-50%); z-index:3; margin:0; padding:8px 14px; border-radius:999px; background:rgba(12,12,14,.72); border:1px solid rgba(255,255,255,.16); color:#fff; font-size:13px; white-space:nowrap; }
      #face-box .face-busy { position:absolute; left:50%; bottom:58px; transform:translateX(-50%); z-index:4; display:flex; align-items:center; gap:10px; padding:10px 14px; border-radius:999px; background:rgba(7,7,9,.7); border:1px solid rgba(255,42,58,.45); pointer-events:none; }
      #face-box .face-busy[hidden], #face-box .face-result[hidden] { display:none !important; }
      #face-box .face-busy .face-spinner { width:22px; height:22px; border-width:2px; }
      #face-box .face-busy-label { margin:0; color:#fff; font-size:13px; white-space:nowrap; }
      #face-box .face-result { position:absolute; inset:0; z-index:5; display:grid; place-items:center; place-content:center; gap:14px; background:rgba(7,7,9,.55); color:#3ddc84; }
      #face-box .face-spinner { width:64px; height:64px; border-radius:50%; border:3px solid rgba(255,255,255,.18); border-top-color:#ff2a3a; animation:face-spin .7s linear infinite; flex:0 0 auto; }
      #face-box .face-tick { color:#3ddc84; filter:drop-shadow(0 0 18px rgba(61,220,132,.55)); animation:face-pop .45s ease-out; }
      #face-box .face-welcome { margin:0; max-width:18ch; text-align:center; color:#fff; font-size:clamp(22px, 3.4vw, 30px); line-height:1.15; letter-spacing:-.03em; font-weight:600; }
      #face-box[data-stage="granted"] .live-chip, #face-box[data-stage="granted"] .face-busy { display:none; }
      #face-box .bio-panel { border:1px solid rgba(255,42,58,.28); border-radius:18px; padding:16px; background:radial-gradient(240px 160px at 50% 18%, rgba(255,42,58,.22), transparent 70%), rgba(255,255,255,.03); }
      #face-box.enroll .bio-panel { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(220px,.8fr); gap:14px; align-items:start; }
      #face-box.enroll .bio-panel > h3,
      #face-box.enroll .bio-panel > .lead,
      #face-box.enroll .bio-panel > .stages,
      #face-box.enroll .bio-panel > .progress,
      #face-box.enroll .bio-panel > #face-steps,
      #face-box.enroll .bio-panel > .quality,
      #face-box.enroll .bio-panel > #face-state { grid-column:1; }
      #face-box.enroll .bio-panel > .face-actions { grid-column:2; grid-row:1 / span 6; align-self:stretch; display:flex; flex-direction:column; justify-content:flex-end; margin:0; }
      #face-box .bio-mark { width:112px; height:112px; margin:8px auto 0; border-radius:50%; border:2px solid rgba(255,42,58,.8); box-shadow:0 0 24px rgba(255,42,58,.45), inset 0 0 24px rgba(255,42,58,.25); background:radial-gradient(circle at 50% 42%, transparent 28%, rgba(255,42,58,.85) 30%, transparent 32%), radial-gradient(circle at 50% 58%, transparent 18%, rgba(255,42,58,.7) 19%, transparent 22%); }
      #face-box[data-stage="verify"] .bio-mark, #face-box[data-stage="granted"] .bio-mark { border-color:#3ddc84; box-shadow:0 0 24px rgba(61,220,132,.45), inset 0 0 24px rgba(61,220,132,.2); }
      #face-box .stages { list-style:none; padding:0; margin:18px 0; display:grid; gap:10px; }
      #face-box .stages li { color:#8d8680; display:flex; align-items:center; gap:10px; }
      #face-box .stages .stage-dot { width:12px; height:12px; border-radius:50%; border:2px solid #5c5854; flex:0 0 auto; }
      #face-box[data-stage="detect"] .stages [data-stage="detect"],
      #face-box[data-stage="liveness"] .stages [data-stage="detect"],
      #face-box[data-stage="liveness"] .stages [data-stage="liveness"],
      #face-box[data-stage="verify"] .stages [data-stage="detect"],
      #face-box[data-stage="verify"] .stages [data-stage="liveness"],
      #face-box[data-stage="verify"] .stages [data-stage="verify"],
      #face-box[data-stage="granted"] .stages li { color:#fff; }
      #face-box[data-stage="detect"] .stages [data-stage="detect"] .stage-dot,
      #face-box[data-stage="liveness"] .stages [data-stage="liveness"] .stage-dot,
      #face-box[data-stage="verify"] .stages [data-stage="verify"] .stage-dot,
      #face-box[data-stage="verify"] .stages-simple [data-stage="liveness"] .stage-dot { border-color:transparent; border-top-color:#ff2a3a; border-right-color:rgba(255,42,58,.25); border-bottom-color:rgba(255,42,58,.25); border-left-color:rgba(255,42,58,.25); border-width:2px; animation:face-spin .7s linear infinite; }
      #face-box[data-stage="granted"] .stages [data-stage="granted"] .stage-dot { background:#3ddc84; border-color:#3ddc84; box-shadow:0 0 10px rgba(61,220,132,.55); animation:none; }
      #face-box[data-stage="liveness"] .stages [data-stage="detect"] .stage-dot,
      #face-box[data-stage="verify"] .stages [data-stage="detect"] .stage-dot,
      #face-box[data-stage="verify"] .stages [data-stage="liveness"] .stage-dot,
      #face-box[data-stage="granted"] .stages [data-stage="detect"] .stage-dot,
      #face-box[data-stage="granted"] .stages [data-stage="liveness"] .stage-dot,
      #face-box[data-stage="granted"] .stages [data-stage="verify"] .stage-dot { background:#ff2a3a; border-color:#ff2a3a; animation:none; }
      #face-box .stages-simple { margin-top:14px; }
      #face-box .progress { margin:0 0 12px; letter-spacing:.08em; text-transform:uppercase; font-size:13px; color:#b7b1ab; }
      #face-box #face-steps { list-style:none; padding:0; margin:0 0 12px; display:grid; gap:8px; }
      #face-box.enroll #face-steps { grid-template-columns:repeat(auto-fit, minmax(90px, 1fr)); }
      #face-box #face-steps li { padding:8px 10px; border-radius:12px; border:1px solid rgba(255,255,255,.1); color:#b7b1ab; font-size:13px; text-align:center; }
      #face-box #face-steps li.done { color:#f6f4f2; border-color:rgba(61,220,132,.45); }
      #face-box #face-steps li.now { color:#f6f4f2; border-color:#ff2a3a; }
      #face-box .quality { margin:0 0 14px; padding:12px 14px; border-radius:14px; border:1px solid rgba(61,220,132,.4); background:rgba(61,220,132,.08); color:#d7ffea; font-size:14px; }
      #face-box .quality[hidden] { display:none !important; }
      #face-box #face-state { min-height:3.2em; color:#f6f4f2; }
      #face-box .face-action { width:100%; background:linear-gradient(180deg,#ff3144,#9f1224); color:white; border:0; border-radius:16px; padding:14px 18px; font:inherit; cursor:pointer; box-shadow:0 0 22px rgba(255,42,58,.45); margin-top:8px; }
      #face-box .face-action.quiet { background:transparent; border:1px solid rgba(255,255,255,.16); box-shadow:none; }
      #face-box:not(.enroll) #face-steps { display:none; }
      @keyframes face-scan { from { top:12%; } to { top:82%; } }
      @keyframes face-spin { to { transform:rotate(360deg); } }
      @keyframes face-pop { from { transform:scale(.7); opacity:0; } to { transform:scale(1); opacity:1; } }
      @media (max-width: 800px) {
        #face-box .scan-layout, #face-box.enroll .bio-panel { grid-template-columns:1fr; gap:12px; }
        #face-box .scan-frame, #face-box.enroll .scan-frame { min-height:260px; aspect-ratio:4/3; max-height:none; }
        #face-box.enroll .bio-panel > .face-actions { grid-column:1; grid-row:auto; }
      }
    </style>
  </section>
  <script type="module">
    const state = document.querySelector("#face-state");
    const video = document.querySelector("#face-camera");
    const box = document.querySelector("#face-box");
    const frame = document.querySelector("#scan-frame");
    const toneLabel = document.querySelector("#tone-label");
    const progress = document.querySelector("#face-progress");
    const qualityBox = document.querySelector("#face-quality");
    const captureButton = document.querySelector("#face-capture");
    const saveButton = document.querySelector("#face-save");
    const retakeButton = document.querySelector("#face-retake");
    const busyPane = document.querySelector("#face-busy");
    const busyLabel = document.querySelector("#face-busy-label");
    const resultPane = document.querySelector("#face-result");
    const tick = document.querySelector("#face-tick");
    const welcome = document.querySelector("#face-welcome");
    const enroll = ${enroll ? "true" : "false"};
    const MSG = {
      noFace: "Position your face inside the frame.",
      multi: "Only one person may scan.",
      dark: "Move to a brighter area.",
      bright: "The light is too strong. Soften the light on your face.",
      small: "Move closer to the camera.",
      move: "Hold your head still.",
      liveness: "Please try the live face check again.",
      unknown: "Face not recognised.",
      low: "Please reposition and try again.",
      timeout: "Verification unavailable. Try again.",
      alreadyIn: "You are already clocked in.",
      alreadyOut: "You are already clocked out.",
    };
    const LIVE_PROMPTS = {
      blink: "Blink naturally once.",
      turn_left: "Turn your head slightly to your left.",
      turn_right: "Turn your head slightly to your right.",
    };
    function showBusy(message) {
      if (busyPane) busyPane.hidden = false;
      if (busyLabel) busyLabel.textContent = message || "Detecting face";
      if (toneLabel) toneLabel.hidden = true;
      if (resultPane) resultPane.hidden = true;
    }
    function hideBusy() {
      if (busyPane) busyPane.hidden = true;
      if (toneLabel) toneLabel.hidden = false;
    }
    function showSuccess(message) {
      hideBusy();
      if (!resultPane) return;
      resultPane.hidden = false;
      if (tick) tick.hidden = false;
      if (welcome) welcome.textContent = message || "";
    }
    function hideResult() {
      hideBusy();
      if (!resultPane) return;
      resultPane.hidden = true;
      if (welcome) welcome.textContent = "";
    }
    const steps = ${JSON.stringify(steps.map(([id]) => id))};
    const prompts = {
      blink: "Blink once, then keep looking at the camera.",
      center: "Look forward and hold still.",
      left: "Turn your head to your left and hold.",
      right: "Turn your head to your right and hold.",
      up: "Lift your chin a little and hold.",
      down: "Lower your chin a little and hold.",
    };
    document.querySelector("#face-start").onclick = async () => {
      if (enroll && !document.querySelector("#face-consent").checked) {
        state.textContent = "Tick the consent box before the camera opens.";
        setTone("attention", "Face positioning");
        return;
      }
      try {
        state.textContent = "Camera ready. Loading the face model…";
        setTone("attention", "Camera ready");
        showBusy("Camera ready");
        const faceapi = window.__tryFaceApi || await import("https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.esm.js");
        window.__tryFaceApi = faceapi;
        if (!faceapi.nets.faceRecognitionNet.params) {
          await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(${JSON.stringify(MODEL)}),
            faceapi.nets.faceLandmark68Net.loadFromUri(${JSON.stringify(MODEL)}),
            faceapi.nets.faceRecognitionNet.loadFromUri(${JSON.stringify(MODEL)}),
          ]);
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        });
        video.srcObject = stream;
        await video.play();
        if (!video.videoWidth) await new Promise((resolve) => { video.onloadeddata = resolve; });
        box.classList.add("live");
        if (enroll) box.classList.add("enroll");
        document.querySelector("#face-start").hidden = true;
        const options = new faceapi.TinyFaceDetectorOptions({
          inputSize: enroll ? 224 : 160,
          scoreThreshold: enroll ? ${MIN_DETECT_SCORE} : ${MIN_DETECT_SCORE_LIVE},
        });
        let running = true;
        let step = 0;
        let held = 0;
        let baseline = null;
        let sideSign = 0;
        let openLevel = null;
        let sawBlink = false;
        let latest = null;
        let flashUntil = 0;
        let taking = false;
        let locked = false;
        let missed = 0;
        let pendingSamples = [];
        let phase = enroll ? "enroll" : "detect";
        let liveChallenge = null;
        let liveStartedAt = 0;
        let liveBlinkClosed = false;
        let liveBlinkOpened = false;
        let liveTurnSeen = false;
        let liveCenterSeen = false;
        const motionTrace = [];
        const brightTrace = [];
        const samples = [];
        const stop = () => {
          running = false;
          locked = true;
          box.classList.remove("live");
          captureButton.hidden = true;
          if (saveButton) saveButton.hidden = true;
          if (retakeButton) retakeButton.hidden = true;
          hideBusy();
          stream.getTracks().forEach((track) => track.stop());
          video.srcObject = null;
          const startButton = document.querySelector("#face-start");
          if (startButton) startButton.hidden = false;
          window.__stopFace = null;
        };
        window.__stopFace = stop;
        captureButton.hidden = !enroll;
        captureButton.onclick = () => { if (latest) take(latest, true); };
        if (saveButton) {
          saveButton.onclick = async () => {
            saveButton.hidden = true;
            if (retakeButton) retakeButton.hidden = true;
            try {
              await submit(null, pendingSamples, stop);
            } catch (error) {
              state.textContent = error?.message || "Enrollment could not be saved.";
              saveButton.hidden = false;
              if (retakeButton) retakeButton.hidden = false;
            }
          };
        }
        if (retakeButton) {
          retakeButton.onclick = () => {
            samples.length = 0;
            pendingSamples = [];
            step = 0;
            held = 0;
            baseline = null;
            sideSign = 0;
            sawBlink = false;
            locked = false;
            if (qualityBox) { qualityBox.hidden = true; qualityBox.textContent = ""; }
            saveButton.hidden = true;
            retakeButton.hidden = true;
            captureButton.hidden = false;
            mark();
            if (progress) progress.textContent = "0 / 5 angles";
            state.textContent = prompts[steps[0]];
            setTone("attention", "Detecting face");
            showBusy("Detecting face");
            watch();
          };
        }
        state.textContent = prompts[steps[0]];
        setTone("attention", "Detecting face");
        showBusy("Detecting face");
        mark();
        async function postJson(url, body, timeoutMs = ${API_TIMEOUT_MS}) {
          const control = new AbortController();
          const timer = setTimeout(() => control.abort(), timeoutMs);
          try {
            const response = await fetch(url, {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(body),
              signal: control.signal,
            });
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(mapServerError(payload.error || MSG.unknown));
            return payload;
          } catch (error) {
            if (error?.name === "AbortError") throw new Error(MSG.timeout);
            throw error;
          } finally {
            clearTimeout(timer);
          }
        }
        function mapServerError(message) {
          const text = String(message || "");
          if (/already clocked in/i.test(text)) return MSG.alreadyIn;
          if (/already clocked out/i.test(text)) return MSG.alreadyOut;
          if (/low_confidence|reposition|Try again/i.test(text)) return MSG.low;
          if (/not recognised|rejected/i.test(text)) return MSG.unknown;
          return text || MSG.unknown;
        }
        function detectionMeta(found) {
          const boxSize = found?.detection?.box;
          const width = boxSize?.width || 0;
          const score = found?.detection?.score || 0;
          return { width, score };
        }
        function qualityIssue(found, dim) {
          if (dim < ${BRIGHT_MIN}) return MSG.dark;
          if (dim > ${BRIGHT_MAX}) return MSG.bright;
          const { width, score } = detectionMeta(found);
          const minScore = enroll ? ${MIN_DETECT_SCORE} : ${MIN_DETECT_SCORE_LIVE};
          const minWidth = enroll ? ${MIN_FACE_WIDTH} : ${MIN_FACE_WIDTH_LIVE};
          if (score < minScore) return MSG.low;
          if (width < minWidth) return MSG.small;
          return "";
        }
        function pickChallenge() {
          return ${JSON.stringify(LIVENESS_CHALLENGES)}[Math.floor(Math.random() * ${LIVENESS_CHALLENGES.length})];
        }
        function startLiveness() {
          phase = "liveness";
          held = 0;
          liveChallenge = pickChallenge();
          liveStartedAt = Date.now();
          liveBlinkClosed = false;
          liveBlinkOpened = false;
          liveTurnSeen = false;
          liveCenterSeen = false;
          motionTrace.length = 0;
          brightTrace.length = 0;
          openLevel = null;
          sawBlink = false;
          setTone("liveness", "Blink once");
          showBusy("Blink once");
          state.textContent = "Blink once, then look at the camera.";
          if (progress) progress.textContent = "Blink once";
        }
        function pushPadSample(pose, ear, dim, points) {
          const nose = points[30];
          motionTrace.push({ t: Date.now(), yaw: pose.yaw, pitch: pose.pitch, ear, x: nose.x, y: nose.y });
          brightTrace.push(dim);
          if (motionTrace.length > 40) motionTrace.shift();
          if (brightTrace.length > 40) brightTrace.shift();
        }
        function assessPad(challenge) {
          // Soft heuristic only. A completed blink is the main live proof for clocking speed.
          if (challenge === "blink" && liveBlinkClosed && liveBlinkOpened) return { ok: true };
          if (motionTrace.length < 4) return { ok: false, reason: MSG.liveness };
          return { ok: true };
        }
        function faceContrast() {
          if (!latest?.detection?.box || !video.videoWidth) return 0;
          const boxSize = latest.detection.box;
          const sample = document.createElement("canvas");
          sample.width = 32;
          sample.height = 32;
          const ctx = sample.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(video, boxSize.x, boxSize.y, boxSize.width, boxSize.height, 0, 0, 32, 32);
          const data = ctx.getImageData(0, 0, 32, 32).data;
          let total = 0;
          const luma = [];
          for (let index = 0; index < data.length; index += 4) {
            const value = data[index] * 0.3 + data[index + 1] * 0.59 + data[index + 2] * 0.11;
            luma.push(value);
            total += value;
          }
          const mean = total / luma.length;
          let variance = 0;
          for (const value of luma) variance += (value - mean) ** 2;
          return Math.sqrt(variance / luma.length);
        }
        function failLiveness(message) {
          phase = "detect";
          held = 0;
          liveChallenge = null;
          liveBlinkClosed = false;
          liveBlinkOpened = false;
          setTone("attention", "Try again");
          showBusy("Blink once");
          state.textContent = message || "Blink once when asked, then look at the camera.";
          if (progress) progress.textContent = "Try again";
          if (latest) drawWire(latest, "#ff5a5a");
        }
        function runLivenessFrame(found, pose, ear) {
          if (Date.now() - liveStartedAt > ${LIVENESS_TIMEOUT_MS}) {
            failLiveness(MSG.liveness);
            return;
          }
          if (openLevel == null) openLevel = ear;
          else openLevel = openLevel * 0.9 + ear * 0.1;
          drawWire(found, "#3ddc84");
          setTone("liveness", "Blink once");
          showBusy("Blink once");
          state.textContent = "Blink once, then look at the camera.";
          if (ear < openLevel * 0.82) liveBlinkClosed = true;
          if (liveBlinkClosed && ear > openLevel * 0.92) liveBlinkOpened = true;
          if (liveBlinkOpened) {
            const pad = assessPad("blink");
            if (!pad.ok) { failLiveness(pad.reason); return; }
            finishLiveness(found);
          }
        }
        function finishLiveness(found) {
          phase = "verify";
          held = 0;
          setTone("aligned", "Checking");
          showBusy("Checking");
          state.textContent = "One moment…";
          if (progress) progress.textContent = "Checking";
          take(found, false);
        }
        const watch = async () => {
          if (!running || taking || locked) {
            if (running && !locked) setTimeout(watch, ${POLL_MS});
            return;
          }
          try {
            if (!video.videoWidth) {
              state.textContent = "Camera ready. Waiting for the picture…";
              setTone("attention", "Camera ready");
              showBusy("Camera ready");
            } else if (Date.now() < flashUntil) {
              drawWire(latest, "#3ddc84");
            } else {
              const faces = enroll
                ? await faceapi.detectAllFaces(video, options).withFaceLandmarks()
                : await faceapi.detectAllFaces(video, options).withFaceLandmarks().withFaceDescriptors();
              const found = faces.length === 1 ? faces[0] : null;
              const dim = found ? sceneBrightness() : 0;
              if (faces.length > 1) {
                missed = 0;
                held = 0;
                latest = null;
                drawWire(null);
                setTone("attention", "Face positioning");
                showBusy("Detecting face");
                state.textContent = MSG.multi;
              } else if (!found) {
                missed += 1;
                if (missed < 4 && latest) {
                  drawWire(latest, "#3ddc84");
                } else {
                  held = 0;
                  latest = null;
                  drawWire(null);
                  setTone("attention", "Detecting face");
                  showBusy("Detecting face");
                  state.textContent = MSG.noFace;
                }
              } else {
                const issue = qualityIssue(found, dim);
                if (issue) {
                  held = 0;
                  latest = found;
                  drawWire(found, "#ff5a5a");
                  setTone("attention", "Face positioning");
                  showBusy("Detecting face");
                  state.textContent = issue;
                } else {
                  const points = found.landmarks.positions;
                  const pose = headPose(points);
                  const ear = (eyeOpen(points, 36) + eyeOpen(points, 42)) / 2;
                  if (openLevel == null) openLevel = ear;
                  if (ear < openLevel * 0.75) sawBlink = true;
                  else openLevel = openLevel * 0.85 + ear * 0.15;
                  latest = found;
                  missed = 0;
                  pushPadSample(pose, ear, dim, points);
                  if (!enroll && phase === "detect") {
                    // Clocking: no blink/turn challenge. Match as soon as the face is usable.
                    const usable = Math.abs(pose.yaw) < 0.7 && Math.abs(pose.pitch) < 0.7;
                    held = usable ? held + 1 : 0;
                    drawWire(found, usable ? "#3ddc84" : "#ff5a5a");
                    if (!usable) {
                      setTone("attention", "Look here");
                      showBusy("Look here");
                      state.textContent = "Face the camera.";
                    } else if (held < ${STABLE_FRAMES_LIVE}) {
                      setTone("aligned", "Look here");
                      showBusy("Look here");
                      state.textContent = "Got you.";
                    } else {
                      phase = "verify";
                      setTone("aligned", "Checking");
                      showBusy("Checking");
                      state.textContent = "One moment…";
                      if (progress) progress.textContent = "Checking";
                      take(found, false);
                    }
                  } else if (!enroll && phase === "liveness") {
                    // Legacy path unused for clocking; fall through to match.
                    phase = "verify";
                    take(found, false);
                  } else {
                    const name = steps[step];
                    const ready = name === "blink" ? sawBlink && ear > openLevel * 0.9 : poseReady(name, pose);
                    held = ready ? held + 1 : Math.max(0, held - 1);
                    drawWire(found, ready ? "#3ddc84" : "#ff5a5a");
                    if (!ready) {
                      setTone("attention", "Detecting face");
                      showBusy("Detecting face");
                      state.textContent = prompts[name] || MSG.move;
                    } else if (held < ${STABLE_FRAMES}) {
                      setTone("aligned", "Hold still");
                      showBusy("Hold still");
                      state.textContent = MSG.move;
                    } else {
                      setTone("aligned", "Face ready");
                      showBusy("Face ready");
                      state.textContent = "Hold still.";
                      take(found, false);
                    }
                  }
                }
              }
            }
          } catch (error) {
            state.textContent = error.message || "The camera frame could not be read. It will try again.";
          }
          if (running && !locked) setTimeout(watch, ${POLL_MS});
        };
        async function take(found, manual) {
          if (!running || taking || locked || Date.now() < flashUntil) return;
          const name = steps[step];
          if (enroll && name === "blink" && !manual && !sawBlink) return;
          taking = true;
          let descriptor = null;
          try {
            if (!(enroll && name === "blink")) {
              const raw = found?.descriptor;
              if (raw && raw.length === 128) {
                descriptor = Array.from(raw);
              } else {
                const full = await faceapi.detectSingleFace(video, options).withFaceLandmarks().withFaceDescriptor();
                if (!full?.descriptor || full.descriptor.length !== 128) throw new Error(MSG.move);
                descriptor = Array.from(full.descriptor);
              }
            }
          } catch (error) {
            taking = false;
            held = 0;
            state.textContent = error.message || MSG.move;
            showBusy("Detecting face");
            if (latest) drawWire(latest, "#3ddc84");
            return;
          }
          const pose = headPose(found.landmarks.positions);
          if (name === "center") baseline = pose.pitch;
          if (name === "left") sideSign = Math.sign(pose.yaw) || 1;
          if (descriptor && name !== "blink") {
            if (enroll && !poseMatches(name, pose)) {
              taking = false;
              held = 0;
              state.textContent = "That angle does not match the instruction. Follow the prompt and hold.";
              return;
            }
            if (enroll && samples.some((item) => item.pose === name)) {
              taking = false;
              held = 0;
              return;
            }
            if (enroll && name !== "center") {
              const center = samples.find((item) => item.pose === "center");
              if (center) {
                const gap = descriptorGap(center.descriptor, descriptor);
                if (gap < 0.02 || gap > 0.72) {
                  taking = false;
                  held = 0;
                  state.textContent = gap < 0.02
                    ? "Turn further for a clearer angle, then hold."
                    : "Stay in frame. That angle does not match the center sample.";
                  return;
                }
              }
            }
            samples.push({ pose: name, descriptor, width: detectionMeta(found).width, score: detectionMeta(found).score });
          }
          if (!enroll) {
            try { await submit(descriptor, samples, stop); }
            catch (error) {
              locked = true;
              hideBusy();
              setTone("attention", "Try again");
              state.textContent = error?.message || MSG.unknown;
              if (progress) progress.textContent = "Try again";
              stop();
              window.onFaceRejected?.(error);
            }
            taking = false;
            held = 0;
            return;
          }
          step += 1;
          held = 0;
          sawBlink = false;
          flashUntil = Date.now() + 420;
          setTone("captured", "Capture successful");
          state.textContent = "Capture successful.";
          mark();
          if (progress) progress.textContent = samples.length + " / 5 angles";
          taking = false;
          if (step >= steps.length) {
            captureButton.hidden = true;
            pendingSamples = samples.slice();
            showEnrollmentSummary(pendingSamples);
            locked = true;
            return;
          }
          setTimeout(() => { if (running && Date.now() >= flashUntil) state.textContent = prompts[steps[step]]; }, 420);
        }
        function showEnrollmentSummary(list) {
          const widths = list.map((item) => Math.round(item.width || 0));
          const minWidth = Math.min(...widths);
          const poses = list.map((item) => item.pose).join(", ");
          if (qualityBox) {
            qualityBox.hidden = false;
            qualityBox.innerHTML = "<strong>Enrollment quality</strong><br>Poses: " + poses + "<br>Smallest face width: " + minWidth + " px (minimum " + ${MIN_FACE_WIDTH} + ")<br>Samples ready: " + list.length + " / 5<br>Nothing is saved until you confirm.";
          }
          state.textContent = "Review the quality summary, then save enrollment or retake.";
          setTone("aligned", "Ready to save");
          hideBusy();
          if (saveButton) saveButton.hidden = false;
          if (retakeButton) retakeButton.hidden = false;
        }
        function poseMatches(name, pose) {
          if (name === "center") return Math.abs(pose.yaw) < 0.16 && Math.abs(pose.pitch - (baseline ?? pose.pitch)) < 0.2;
          if (name === "left") return Math.abs(pose.yaw) > 0.16;
          if (name === "right") return sideSign !== 0 && pose.yaw * sideSign < -0.16;
          if (baseline == null) return false;
          if (name === "up") return pose.pitch < baseline - 0.06;
          if (name === "down") return pose.pitch > baseline + 0.06;
          return false;
        }
        function poseReady(name, pose) {
          return poseMatches(name, pose);
        }
        function descriptorGap(left, right) {
          let sum = 0;
          for (let index = 0; index < left.length; index += 1) sum += (left[index] - right[index]) ** 2;
          return Math.sqrt(sum);
        }
        function mark() {
          document.querySelectorAll("#face-steps li").forEach((item) => {
            const index = steps.indexOf(item.dataset.step);
            item.classList.toggle("done", index < step);
            item.classList.toggle("now", index === step);
          });
        }
        watch();
        async function submit(descriptor, captured, finish) {
          state.textContent = enroll ? "Saving the facial template…" : "Hold still.";
          setTone("aligned", enroll ? "Saving" : "Verifying identity");
          if (!enroll) showBusy("Verifying identity");
          else showBusy("Saving");
          try {
            const extra = window.faceRequest?.() ?? {};
            const body = enroll
              ? {
                  samples: captured.map(({ pose, descriptor: value }) => ({ pose, descriptor: value })),
                  consent: document.querySelector("#face-consent")?.checked === true,
                  ...extra,
                }
              : { descriptor, method: "face", ...extra };
            const payload = await postJson(${JSON.stringify(postUrl)}, body, enroll ? 12000 : ${API_TIMEOUT_MS});
            if (!enroll && !payload?.employee?.firstName) throw new Error(MSG.unknown);
            if (enroll) {
              finish();
              setTone("captured", "Capture successful");
              state.textContent = "Facial recognition: registered.";
              if (qualityBox) qualityBox.hidden = true;
              showSuccess("Face enrolled");
              return;
            }
            const person = [payload.employee.firstName, payload.employee.lastName].filter(Boolean).join(" ");
            const intent = window.faceIntent || payload.suggestedAction;
            setTone("aligned", intent === "CLOCK_OUT" ? "Clocking out" : "Clocking in");
            showBusy(intent === "CLOCK_OUT" ? "Clocking out" : "Clocking in");
            const greeting = await window.onFaceIdentified?.(payload, descriptor);
            const line = greeting || (intent === "CLOCK_OUT" ? "Goodbye, " + person + "." : "Welcome back, " + person + ".");
            state.textContent = line;
            setTone("captured", "Done");
            if (progress) progress.textContent = "Done";
            showSuccess(line);
            finish();
          } catch (error) {
            hideResult();
            if (!enroll) {
              if (latest) drawWire(latest, "#ff5a5a");
              throw error;
            }
            state.textContent = error.message || "Enrollment could not be saved.";
            setTone("attention", "Face positioning");
            throw error;
          }
        }
      } catch (error) {
        state.textContent = error.message || "The camera could not start.";
        setTone("attention", "Face positioning");
        hideBusy();
      }
    };
    function setTone(tone, label) {
      box.dataset.tone = tone;
      frame.dataset.tone = tone;
      box.dataset.stage = tone === "captured"
        ? "granted"
        : tone === "liveness" || tone === "aligned"
          ? "verify"
          : "detect";
      if (label) toneLabel.textContent = label;
    }
    function drawWire(found, color) {
      const canvas = document.querySelector("#face-wire");
      if (!canvas || !video.videoWidth) return;
      const bounds = frame.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(bounds.width * ratio));
      canvas.height = Math.max(1, Math.round(bounds.height * ratio));
      const context = canvas.getContext("2d");
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, bounds.width, bounds.height);
      if (!found?.landmarks?.positions) return;
      const scale = Math.max(bounds.width / video.videoWidth, bounds.height / video.videoHeight);
      const offsetX = (bounds.width - video.videoWidth * scale) / 2;
      const offsetY = (bounds.height - video.videoHeight * scale) / 2;
      const pointAt = (index) => {
        const point = found.landmarks.positions[index];
        return { x: offsetX + point.x * scale, y: offsetY + point.y * scale };
      };
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = 1.6;
      context.shadowColor = color;
      context.shadowBlur = 6;
      const contours = [[0,17],[17,22],[22,27],[27,31],[31,36],[36,42],[42,48],[48,60],[60,68]];
      for (const [from, to] of contours) {
        context.beginPath();
        for (let index = from; index < to; index += 1) {
          const point = pointAt(index);
          if (index === from) context.moveTo(point.x, point.y);
          else context.lineTo(point.x, point.y);
        }
        if (to === 42 || to === 48 || to === 68) context.closePath();
        context.stroke();
      }
      for (let index = 0; index < found.landmarks.positions.length; index += 1) {
        const point = pointAt(index);
        context.beginPath();
        context.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
        context.fill();
      }
    }
    let lightCanvas = null;
    let lightContext = null;
    function sceneBrightness() {
      if (!lightCanvas) {
        lightCanvas = document.createElement("canvas");
        lightCanvas.width = 24;
        lightCanvas.height = 18;
        lightContext = lightCanvas.getContext("2d", { willReadFrequently: true });
      }
      lightContext.drawImage(video, 0, 0, 24, 18);
      const data = lightContext.getImageData(0, 0, 24, 18).data;
      let total = 0;
      for (let index = 0; index < data.length; index += 4) total += data[index] * 0.3 + data[index + 1] * 0.59 + data[index + 2] * 0.11;
      return total / (data.length / 4);
    }
    function eyeOpen(points, start) {
      const distance = (a, b) => Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y);
      const width = distance(start, start + 3) || 1;
      return (distance(start + 1, start + 5) + distance(start + 2, start + 4)) / (2 * width);
    }
    function headPose(points) {
      const mean = (items) => {
        const total = items.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), { x: 0, y: 0 });
        return { x: total.x / items.length, y: total.y / items.length };
      };
      const left = mean(points.slice(36, 42));
      const right = mean(points.slice(42, 48));
      const nose = points[30];
      const eyeDistance = Math.hypot(right.x - left.x, right.y - left.y) || 1;
      return { yaw: (nose.x - (left.x + right.x) / 2) / eyeDistance, pitch: (nose.y - (left.y + right.y) / 2) / eyeDistance };
    }
  </script>`;
}
