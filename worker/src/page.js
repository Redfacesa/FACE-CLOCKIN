import { faceCapture } from "./faceui.js";
import { faceRuntimeBootstrap } from "./face-runtime.js";

export function kioskPage(code) {
 const stationCode = String(code).replace(/[^a-zA-Z0-9_-]/g, "");
 return `<!doctype html>
<html lang="en">
<head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <meta name="theme-color" content="#070709">
 <meta name="apple-mobile-web-app-capable" content="yes">
 <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
 <meta name="mobile-web-app-capable" content="yes">
 <link rel="manifest" href="/manifest.webmanifest">
 <title>Clock in</title>
 <script>${faceRuntimeBootstrap()}</script>
 <style>
 :root { color-scheme: dark; --red:#ff2a3a; --muted:#b7b1ab; --line:rgba(255,255,255,.12); --safe-top:env(safe-area-inset-top, 0px); --safe-bottom:env(safe-area-inset-bottom, 0px); }
 * { box-sizing: border-box; }
 html, body { min-height:100%; }
 body { margin:0; min-height:100vh; min-height:100dvh; color:#f6f4f2; font-family:"Avenir Next","Segoe UI",sans-serif; background:
 radial-gradient(520px 180px at 0 0, rgba(255,42,58,.45), transparent 70%),
 radial-gradient(520px 180px at 100% 0, rgba(255,42,58,.28), transparent 72%),
 #070709; -webkit-tap-highlight-color:transparent; overscroll-behavior-y:none; }
 main { max-width:1180px; margin:0 auto; padding:calc(22px + var(--safe-top)) 22px calc(48px + var(--safe-bottom)); }
 @media (max-width:720px) {
 main { padding:calc(14px + var(--safe-top)) 14px calc(28px + var(--safe-bottom)); }
 button, .face-action, input { min-height:48px; font-size:16px; }
 }
 @media (display-mode: standalone) { body { user-select:none; } }
 .term-bar { display:flex; justify-content:space-between; align-items:center; gap:16px; margin-bottom:22px; }
 .brand { display:flex; gap:12px; align-items:center; }
 .brand img.r { height:40px; width:auto; border-radius:0; object-fit:contain; background:transparent; box-shadow:none; }
 .brand strong { display:block; letter-spacing:.14em; font-size:14px; }
 .brand em { color:#ff2a3a; font-style:normal; }
 .brand small, .foot { color:var(--muted); letter-spacing:.04em; }
 .term-meta { display:flex; align-items:center; gap:16px; }
 .ready { display:inline-flex; align-items:center; gap:8px; border:1px solid rgba(61,220,132,.45); border-radius:999px; padding:8px 12px; color:#d7ffea; font-size:13px; }
 .pulse { width:8px; height:8px; border-radius:50%; background:#3ddc84; box-shadow:0 0 12px #3ddc84; }
 .term-meta strong { display:block; font-size:18px; }
 .term-meta span { color:var(--muted); font-size:12px; }
 h1 { font-size:clamp(40px, 6vw, 72px); line-height:.92; margin:8px 0; font-weight:560; letter-spacing:-.045em; }
 .time { font-size:clamp(56px, 8vw, 84px); margin:0; letter-spacing:-.05em; }
 .muted { color:var(--muted); }
 .intent { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:18px; }
 .actions { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12px; margin-top:16px; }
 button { font:inherit; color:inherit; background:rgba(255,255,255,.04); border:1px solid var(--line); border-radius:18px; padding:18px; text-align:left; min-height:84px; box-shadow:inset 0 0 0 1px rgba(255,255,255,.03); }
 button span { color:var(--muted); display:block; margin-top:4px; }
 button strong { display:block; font-size:20px; }
 button.primary { background:linear-gradient(180deg,#ff3144,#9f1224); border-color:transparent; box-shadow:0 0 24px rgba(255,42,58,.4); }
 button.primary span { color:rgba(255,255,255,.82); }
 button.picked { border-color:rgba(255,42,58,.75); box-shadow:0 0 18px rgba(255,42,58,.28); }
 button.text, #face-back, #intent-back { background:transparent; border:1px solid rgba(255,42,58,.4); min-height:0; width:auto; border-radius:16px; padding:12px 16px; color:#fff; box-shadow:0 0 16px rgba(255,42,58,.2); }
 .panel { margin-top:8px; } .hidden { display:none; }
 .success-card { margin-top:18px; border:1px solid rgba(61,220,132,.4); border-radius:28px; padding:28px 22px; background:radial-gradient(280px 160px at 50% 0, rgba(61,220,132,.18), transparent 70%), rgba(255,255,255,.03); text-align:center; }
 .success-tick { width:78px; height:78px; margin:0 auto 14px; border-radius:50%; display:grid; place-items:center; color:#3ddc84; border:3px solid #3ddc84; box-shadow:0 0 24px rgba(61,220,132,.45); animation:pop .45s ease-out; }
 .success-tick svg { width:42px; height:42px; }
 @keyframes pop { from { transform:scale(.7); opacity:0; } to { transform:scale(1); opacity:1; } }
 video.qr-cam { width:100%; max-height:360px; border-radius:22px; background:#111; object-fit:cover; box-shadow:inset 0 0 0 2px #ff2a3a; }
 .foot { margin-top:28px; font-size:13px; }
 input { width:100%; font:inherit; padding:14px; border-radius:14px; border:1px solid var(--line); background:rgba(0,0,0,.35); color:white; }
 .error { color:#f0c2c6; }
 @media (max-width:800px) { main { padding:calc(12px + var(--safe-top)) 12px calc(32px + var(--safe-bottom)); } .term-bar { position:sticky; top:0; z-index:5; padding:10px 0; background:rgba(7,7,9,.88); backdrop-filter:blur(14px); } .term-bar, .term-meta { align-items:flex-start; } .intent, .actions { grid-template-columns:1fr; } button { min-height:64px; border-radius:20px; } }
 </style>
</head>
<body>
 <main>
 <header class="term-bar">
 <div class="brand"><img class="r" src="/assets/mail-logo.png" height="40" alt="Clok It"></div>
 <div class="term-meta"><p class="ready"><span class="pulse"></span> System ready</p><div><strong id="clock">--:--</strong><span id="date">None</span></div></div>
 </header>
 <section id="home">
 <p class="muted" id="online">Station online</p>
 <section id="pick-intent">
 <p>Are you clocking in or clocking out?</p>
 <p class="muted">One person at a time. After each punch the station resets for the next employee.</p>
 <div class="intent">
 <button class="primary" id="pick-in" type="button"><strong>Clock in</strong><span>Start your shift</span></button>
 <button id="pick-out" type="button"><strong>Clock out</strong><span>End your shift</span></button>
 </div>
 </section>
 <section id="pick-method" class="hidden">
 <p class="muted" id="intent-label">Choose how to clock in</p>
 <p>Use your face, tap a card, or scan your QR pass.</p>
 <div class="actions">
 <button class="primary" id="face" type="button"><strong>Face</strong><span>Look here</span></button>
 <button id="nfc" type="button"><strong>NFC</strong><span>Tap your card</span></button>
 <button id="qr" type="button"><strong>QR pass</strong><span>Scan, then PIN</span></button>
 </div>
 <p><button class="text" id="pin" type="button">Employee number and PIN</button> <button class="text" id="intent-back" type="button">Back</button></p>
 </section>
 <p class="error" id="home-error"></p>
 </section>
 <section id="flow" class="panel hidden"></section>
 <section id="face-panel" class="panel hidden">${faceCapture({
 heading: "Scan your face",
 detail: "Look at the camera. Your face stays on screen while the landmarks follow your eyes, nose, mouth and jaw.",
 mode: "identify",
 postUrl: "/api/identify",
 })}<p><button id="face-back" type="button">Cancel</button></p></section>
 <p class="foot">RedFace · Secure, smart, seamless · © Red Face (Pty) Ltd</p>
 </main>
 <script>
 const stationCode = "${stationCode}";
 const state = { station: null, zone: "Africa/Johannesburg", intent: null };
 const home = document.querySelector("#home");
 const flow = document.querySelector("#flow");
 const pickIntent = document.querySelector("#pick-intent");
 const pickMethod = document.querySelector("#pick-method");
 const intentLabel = document.querySelector("#intent-label");
 const brandLine = document.querySelector(".brand strong");

 const facePanel = document.querySelector("#face-panel");
 let idleTimer = null;
 let successTimer = null;
 let cameraPrivacyTimer = null;
 let nfcAbort = null;
 function newAttemptId() {
 return (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + "-" + Math.random().toString(16).slice(2);
 }
 function clearIdle() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }
 function clearSuccessTimer() { if (successTimer) { clearTimeout(successTimer); successTimer = null; } }
 function clearCameraPrivacy() { if (cameraPrivacyTimer) { clearTimeout(cameraPrivacyTimer); cameraPrivacyTimer = null; } }
 function armIdle(ms) {
 clearIdle();
 idleTimer = setTimeout(() => readyForNext(), ms || 45000);
 }
 function armCameraPrivacy(ms) {
 clearCameraPrivacy();
 cameraPrivacyTimer = setTimeout(() => {
  try { window.__releaseFace?.(); } catch (_) {}
  try { window.__clokItFace?.releaseCamera?.(); } catch (_) {}
 }, ms || 45000);
 }
 function resetRecognition() { flow.innerHTML = ""; flow.classList.add("hidden"); }
 function stopAllReaders() {
 stopQr();
 try { window.__stopFace?.(); } catch (_) {}
 if (nfcAbort) { try { nfcAbort.abort(); } catch (_) {} nfcAbort = null; }
 const start = document.querySelector("#face-start");
 if (start) start.hidden = false;
 const result = document.querySelector("#face-result");
 if (result) result.hidden = true;
 const welcome = document.querySelector("#face-welcome");
 if (welcome) welcome.textContent = "";
 window.__lastFaceDescriptor = null;
 window.__lastFaceTicket = null;
 }
 function readyForNext() {
 clearIdle();
 clearSuccessTimer();
 stopAllReaders();
 armCameraPrivacy(45000);
 resetRecognition();
 facePanel.classList.add("hidden");
 home.classList.remove("hidden");
 state.intent = null;
 window.faceIntent = null;
 pickIntent.classList.remove("hidden");
 pickMethod.classList.add("hidden");
 document.querySelector("#home-error").textContent = "";
 if (brandLine) brandLine.innerHTML = 'CLOK <em>IT</em>';
 }
 function showHome() { readyForNext(); }
 function showMethods(intent) {
 state.intent = intent;
 window.faceIntent = intent;
 const leaving = intent === "CLOCK_OUT";
 pickIntent.classList.add("hidden");
 pickMethod.classList.remove("hidden");
 intentLabel.textContent = leaving ? "Choose how to clock out" : "Choose how to clock in";
 if (brandLine) brandLine.innerHTML = leaving ? 'CLOK <em>OUT</em>' : 'CLOK <em>IN</em>';
 document.querySelector("#home-error").textContent = "";
 // Preload models only. Camera starts after explicit Face selection.
 try { window.__clokItFace?.ensureModels?.(); } catch (_) {}
 armIdle(45000);
 }
 function showFlow(html) {
 clearIdle();
 home.classList.add("hidden");
 facePanel.classList.add("hidden");
 flow.classList.remove("hidden");
 flow.innerHTML = html;
 }
 function showFaceFailure(message) {
 const text = String(message || "Face not recognised.").replace(/[<>]/g, "");
 showFlow('<p class="muted">Recognition failed</p><h1>' + text + '</h1><p>Please try again or use another clocking method.</p><div class="actions"><button type="button" id="fail-nfc"><strong>NFC</strong><span>Tap a registered card</span></button><button type="button" id="fail-qr"><strong>QR pass</strong><span>Scan, then PIN</span></button><button type="button" id="fail-pin"><strong>PIN</strong><span>Number and personal PIN</span></button></div><p><button class="primary" type="button" id="fail-face">Try face again</button> <button class="text" type="button" id="fail-home">Next person</button></p>');
 document.querySelector("#fail-qr").onclick = startQr;
 document.querySelector("#fail-nfc").onclick = startNfc;
 document.querySelector("#fail-pin").onclick = startPin;
 document.querySelector("#fail-face").onclick = startFace;
 document.querySelector("#fail-home").onclick = readyForNext;
 armIdle(20000);
 }

 async function api(path, body) {
 const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
 const payload = await response.json();
 if (!response.ok) {
 const error = new Error(payload.error || "The station could not verify that.");
 error.attendanceEventId = payload.attendanceEventId || null;
 error.eventType = payload.eventType || null;
 throw error;
 }
 return payload;
 }

 function tick() {
 const now = new Date();
 document.querySelector("#clock").textContent = new Intl.DateTimeFormat("en-ZA", { timeZone: state.zone, hour: "2-digit", minute: "2-digit" }).format(now);
 document.querySelector("#date").textContent = new Intl.DateTimeFormat("en-ZA", { timeZone: state.zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now).toUpperCase();
 }

 function chosenAction(fallback) {
 return state.intent || fallback || "CLOCK_IN";
 }

 function present(proof) {
 return async function finish() {
 const identified = await api("/api/identify", proofBody(proof));
 const action = chosenAction(identified.suggestedAction);
 const gps = await readGps();
 try { render(await api("/api/clock", { ...proofBody(proof), action, gps, clientEventId: newAttemptId() })); }
 catch (error) {
 showFlow('<h1>' + String(error.message || "Could not record attendance.").replace(/[<>]/g, "") + '</h1><p><button class="primary" id="back" type="button">Next person</button></p>');
 document.querySelector("#back").onclick = readyForNext;
 armIdle(8000);
 }
 };
 }

 function proofBody(proof) {
 return { method: proof.method, stationId: state.station.id, token: proof.token, cardUid: proof.cardUid, employeeNumber: proof.employeeNumber, pin: proof.pin, descriptor: proof.descriptor };
 }

 async function readGps() {
 if (!navigator.geolocation) return null;
 return new Promise((resolve) => {
 const timer = setTimeout(() => resolve(null), 4000);
 navigator.geolocation.getCurrentPosition(
 (pos) => {
 clearTimeout(timer);
 resolve({
 latitude: pos.coords.latitude,
 longitude: pos.coords.longitude,
 accuracy_m: pos.coords.accuracy,
 });
 },
 () => {
 clearTimeout(timer);
 resolve(null);
 },
 { enableHighAccuracy: true, timeout: 3500, maximumAge: 15000 },
 );
 });
 }

 function notifyParent(result) {
 try {
 if (window.parent && window.parent !== window) {
 window.parent.postMessage(
 {
 source: "clokit",
 type: "attendance",
 eventType: result.eventType,
 employeeId: result.employee?.id || null,
 email: result.employee?.email || null,
 attendanceEventId: result.attendanceEventId || null,
 gps: result.gps || null,
 workDate: result.workDate || null,
 timeLabel: result.timeLabel || null,
 },
 "*",
 );
 }
 } catch (_) {}
 }

 function render(result) {
 stopAllReaders();
 notifyParent(result);
 const accessEnter = result.eventType === "ZONE_ENTER" || result.accessMode === "zone_enter";
 const accessExit = result.eventType === "ZONE_EXIT" || result.accessMode === "zone_exit";
 const leaving = result.eventType === "CLOCK_OUT";
 const name = [result.employee.firstName, result.employee.lastName].filter(Boolean).join(" ").replace(/[<>]/g, "");
 const headline = accessExit
 ? "Zone exit, " + name + "."
 : accessEnter
 ? "Access granted, " + name + "."
 : leaving ? "Goodbye, " + name + "." : "Welcome back, " + name + ".";
 const detail = accessExit
 ? "Zone exit recorded"
 : accessEnter
 ? "Zone entry recorded"
 : leaving ? "Clock-out successful" : "Clock-in successful";
 showFlow('<div class="success-card"><div class="success-tick" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><path d="M12 25.5 L20.5 34 L36 15.5" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div><p class="muted">' + detail + '</p><div class="time">' + result.timeLabel + '</div><h1>' + headline + '</h1><p class="muted" style="margin-top:12px">Ready for the next person</p></div><p><button class="primary" id="done" type="button">Next person</button></p>');
 document.querySelector("#done").onclick = readyForNext;
 clearSuccessTimer();
 const embedDone = new URLSearchParams(location.search).get("method") === "face" || new URLSearchParams(location.search).get("intent");
 successTimer = setTimeout(() => {
  if (embedDone) {
   stopAllReaders();
   armCameraPrivacy(45000);
   return;
  }
  readyForNext();
 }, 2400);
 }

 async function startNfc() {
 stopAllReaders();
 try { window.__releaseFace?.(); } catch (_) {}
 try { window.__clokItFace?.releaseCamera?.(); } catch (_) {}
 showFlow('<h1>Tap NFC card</h1><p id="nfc-state">Hold the card on the reader.</p><p class="error" id="err"></p><p><button id="back" type="button">Back</button></p>');
 document.querySelector("#back").onclick = readyForNext;
 armIdle(45000);
 if (!("NDEFReader" in window)) { document.querySelector("#nfc-state").textContent = "This station has no NFC reader."; return; }
 try {
 nfcAbort = new AbortController();
 const reader = new NDEFReader();
 await reader.scan({ signal: nfcAbort.signal });
 reader.onreading = async (event) => {
 const record = [...event.message.records].find((item) => item.recordType === "url" || item.recordType === "text");
 let token = "";
 if (record && record.recordType === "url") token = new TextDecoder().decode(record.data);
 if (record && record.recordType === "text") token = new TextDecoder(record.encoding || "utf-8").decode(record.data);
 token = token || event.serialNumber || "";
 try { await present({ method: "nfc", token, cardUid: token })(); }
 catch (error) { if (document.querySelector("#err")) document.querySelector("#err").textContent = error.message; }
 };
 } catch (error) {
 if (error.name === "AbortError") return;
 if (document.querySelector("#err")) document.querySelector("#err").textContent = error.message;
 }
 }

 function askQrPin(token, name) {
 stopQr();
 const safe = String(name || "there").replace(/[<>]/g, "");
 showFlow('<p class="muted">QR identified</p><h1>' + safe + '</h1><p>The pass only identifies them. Enter their PIN to record attendance.</p><form id="qr-pin"><label>PIN<input name="pin" inputmode="numeric" autocomplete="one-time-code" required minlength="4" maxlength="6"></label><p><button class="primary" type="submit">Confirm punch</button> <button id="back" type="button">Back</button></p><p class="error" id="err"></p></form>');
 document.querySelector("#back").onclick = readyForNext;
 armIdle(45000);
 const pinInput = document.querySelector("#qr-pin input[name=pin]");
 if (pinInput) pinInput.focus();
 document.querySelector("#qr-pin").onsubmit = async (event) => {
 event.preventDefault();
 const pin = new FormData(event.target).get("pin");
 try {
 const identified = await api("/api/identify", { method: "qr", stationId: state.station.id, token });
 render(await api("/api/clock", { method: "qr", stationId: state.station.id, token, pin, action: chosenAction(identified.suggestedAction), clientEventId: newAttemptId() }));
 } catch (error) { document.querySelector("#err").textContent = error.message; }
 };
 }

 let qrStream = null;
 function stopQr() {
 if (qrStream) qrStream.getTracks().forEach((track) => track.stop());
 qrStream = null;
 const cam = document.querySelector("#qr-cam");
 if (cam) cam.srcObject = null;
 }

 async function openQrCamera() {
 const attempts = [
 { facingMode: { ideal: "environment" } },
 { facingMode: "user" },
 true,
 ];
 let lastError = null;
 for (const video of attempts) {
 try {
 return await navigator.mediaDevices.getUserMedia({ video, audio: false });
 } catch (error) {
 lastError = error;
 }
 }
 throw lastError || new Error("Camera unavailable for QR.");
 }

 async function startQr() {
 stopAllReaders();
 try { window.__releaseFace?.(); } catch (_) {}
 try { window.__clokItFace?.releaseCamera?.(); } catch (_) {}
 showFlow('<p class="muted">QR pass</p><h1>Scan the employee pass</h1><p>Hold the personal QR in front of this camera. After the scan, enter that employee’s PIN.</p><video class="qr-cam" id="qr-cam" autoplay muted playsinline></video><p id="qr-state">Looking for a QR code…</p><p class="error" id="err"></p><p><button id="back" type="button">Back</button></p>');
 document.querySelector("#back").onclick = readyForNext;
 armIdle(60000);
 const stateNode = document.querySelector("#qr-state");
 if (!("BarcodeDetector" in window)) {
 stateNode.textContent = "This browser cannot scan a QR code. Use Face, NFC, or PIN on this device.";
 return;
 }
 try {
 qrStream = await openQrCamera();
 const video = document.querySelector("#qr-cam");
 video.srcObject = qrStream;
 await video.play();
 const detector = new BarcodeDetector({ formats: ["qr_code"] });
 let busy = false;
 const loop = async () => {
 if (!qrStream || busy) return;
 busy = true;
 try {
 if (video.readyState >= 2) {
 const codes = await detector.detect(video);
 const raw = codes[0]?.rawValue || "";
 if (raw) {
 stopQr();
 stateNode.textContent = "Pass found. Checking…";
 const identified = await api("/api/identify", { method: "qr", stationId: state.station.id, token: raw });
 if (identified.suggestedAction === "ZONE_ENTER" || identified.suggestedAction === "ZONE_EXIT"
 || identified.accessMode === "zone_enter" || identified.accessMode === "zone_exit") {
 render(await api("/api/clock", {
 method: "qr",
 stationId: state.station.id,
 token: raw,
 action: identified.suggestedAction === "ZONE_EXIT" ? "ZONE_EXIT" : "ZONE_ENTER",
 clientEventId: newAttemptId(),
 }));
 } else {
 askQrPin(raw, identified.employee.firstName);
 }
 return;
 }
 }
 } catch (error) {
 if (document.querySelector("#err")) document.querySelector("#err").textContent = error.message;
 }
 busy = false;
 if (qrStream) requestAnimationFrame(loop);
 };
 if (video.readyState >= 1) loop();
 else video.onloadedmetadata = () => loop();
 } catch (error) {
 stateNode.textContent = error.message || "Camera unavailable for QR.";
 }
 }

 function startFace() {
 clearIdle();
 clearCameraPrivacy();
 stopAllReaders();
 resetRecognition();
 home.classList.add("hidden");
 facePanel.classList.remove("hidden");
 armIdle(60000);
 const start = document.querySelector("#face-start");
 if (start) {
 start.hidden = false;
 start.click();
 }
 }

 function startPin() {
 stopAllReaders();
 try { window.__releaseFace?.(); } catch (_) {}
 try { window.__clokItFace?.releaseCamera?.(); } catch (_) {}
 showFlow('<h1>PIN</h1><form id="pin-form"><label>Employee number<input name="employeeNumber" autocomplete="off" required></label><label>PIN<input name="pin" inputmode="numeric" autocomplete="one-time-code" required></label><p><button class="primary" type="submit">Verify</button> <button id="back" type="button">Back</button></p><p class="error" id="err"></p></form>');
 document.querySelector("#back").onclick = readyForNext;
 armIdle(45000);
 document.querySelector("#pin-form").onsubmit = async (event) => {
 event.preventDefault();
 const data = new FormData(event.target);
 try { await present({ method: "pin", employeeNumber: data.get("employeeNumber"), pin: data.get("pin") })(); }
 catch (error) { document.querySelector("#err").textContent = error.message; }
 };
 }

 async function boot() {
 const response = await fetch("/api/kiosk?code=" + encodeURIComponent(stationCode));
 const payload = await response.json();
 if (!response.ok) throw new Error(payload.error || "Station unavailable");
 state.station = payload.station;
 state.zone = payload.station.timezone || state.zone;
 document.querySelector("#online").textContent = "Station online · " + payload.station.name;
 tick();
 setInterval(tick, 1000);
 try {
 window.__clokItFace?.ensureModels?.().then(() => {
  document.querySelector("#online").textContent = "Station online · " + payload.station.name + " · Face ready";
 }).catch(() => {
  document.querySelector("#online").textContent = "Station online · " + payload.station.name;
 });
 } catch (_) {}
 window.faceRequest = () => ({ stationId: state.station.id, action: state.intent || undefined });
 window.onFaceAttemptStart = () => {
 clearIdle();
 resetRecognition();
 home.classList.add("hidden");
 facePanel.classList.remove("hidden");
 armIdle(60000);
 };
 window.onFaceRejected = (error) => {
 window.__lastFaceDescriptor = null;
 window.__lastFaceTicket = null;
 showFaceFailure(error?.message || "Face not recognised.");
 };
 window.onFaceIdentified = async (payload, descriptor) => {
 if (!payload?.employee?.firstName) throw new Error("Face not recognised.");
 const action = chosenAction(payload.suggestedAction);
 const gps = await readGps();
 let result;
 try {
 result = await api("/api/clock", {
 method: "face",
 stationId: state.station.id,
 action,
 gps,
 clientEventId: newAttemptId(),
 ...(payload.faceTicket
 ? { faceTicket: payload.faceTicket }
 : { descriptor }),
 });
 } catch (error) {
 const message = String(error?.message || "");
 if (/already clocked in/i.test(message) && error.attendanceEventId && window.parent !== window) {
  result = {
   eventType: "CLOCK_IN",
   attendanceEventId: error.attendanceEventId,
   employee: payload.employee,
  };
 } else {
  if (/already clocked in/i.test(message)) throw new Error("You are already clocked in.");
  if (/already clocked out/i.test(message)) throw new Error("You are already clocked out.");
  throw error;
 }
 }
 notifyParent(result);
 const leaving = result.eventType === "CLOCK_OUT";
 const name = [result.employee.firstName, result.employee.lastName].filter(Boolean).join(" ");
 const greeting = leaving ? "Goodbye, " + name + "." : "Welcome back, " + name + ".";
 clearIdle();
 clearSuccessTimer();
 const embed = new URLSearchParams(location.search).get("method") === "face" || new URLSearchParams(location.search).get("intent");
 successTimer = setTimeout(() => {
  if (embed) {
   stopAllReaders();
   armCameraPrivacy(45000);
   return;
  }
  readyForNext();
 }, 2200);
 return greeting;
 };
 document.querySelector("#face-back").onclick = () => {
 try { window.__releaseFace?.(); } catch (_) {}
 try { window.__clokItFace?.releaseCamera?.(); } catch (_) {}
 readyForNext();
 };
 window.addEventListener("pagehide", () => {
 try { window.__releaseFace?.(); } catch (_) {}
 try { window.__clokItFace?.releaseCamera?.(); } catch (_) {}
 });
 document.querySelector("#pick-in").onclick = () => showMethods("CLOCK_IN");
 document.querySelector("#pick-out").onclick = () => showMethods("CLOCK_OUT");
 document.querySelector("#intent-back").onclick = readyForNext;
 document.querySelector("#nfc").onclick = startNfc;
 document.querySelector("#qr").onclick = () => startQr().catch((error) => { document.querySelector("#home-error").textContent = error.message; });
 document.querySelector("#face").onclick = startFace;
 document.querySelector("#pin").onclick = startPin;
 const params = new URLSearchParams(location.search);
 const embedIntent = params.get("intent");
 const embedMethod = params.get("method");
 if (embedIntent === "CLOCK_IN" || embedIntent === "CLOCK_OUT") {
 showMethods(embedIntent);
 if (embedMethod === "face") startFace();
 }
 }
 boot().catch((error) => { document.querySelector("#home-error").textContent = error.message; });
 </script>
</body>
</html>`;
}

export function phoneConfirmPage({ name, action, token, error = "" }) {
 const verb = action === "CLOCK_OUT" ? "clocking out" : "clocking in";
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Confirm attendance</title></head><body style="font-family:sans-serif;background:#141414;color:white"><main style="max-width:420px;margin:40px auto;padding:0 16px"><p style="letter-spacing:.2em">REDFACE</p><h1>Are you ${verb}, ${escapeHtml(name)}?</h1><p>Enter your PIN. This confirms the clocking is yours.</p>${error ? `<p style="color:#f0c2c6">${escapeHtml(error)}</p>` : ""}<form method="post"><input type="hidden" name="action" value="${escapeHtml(action)}"><label>PIN<br><input name="pin" inputmode="numeric" required minlength="4" maxlength="6" style="font:inherit;padding:12px;width:100%;margin:8px 0"></label><p><button type="submit" style="background:#9f1d2d;color:white;border:0;border-radius:999px;padding:12px 16px;font:inherit">Confirm</button></p></form><p style="color:#a3a3a3">© Red Face (Pty) Ltd</p></main></body></html>`;
}

export function phonePage({ title, body }) {
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head><body style="font-family:sans-serif;background:#141414;color:white"><main style="max-width:420px;margin:40px auto"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(body)}</p></main></body></html>`;
}

function escapeHtml(value) {
 return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
