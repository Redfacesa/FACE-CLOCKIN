import { BRAND } from "./brand.js";
import { INDUSTRIES } from "./platform.js";
import { PACKAGE_INCLUDES, PRICING, packageIncludesHtml, setupProductLabel, subscriptionProductLabel } from "./pricing.js";

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const publicStyle = `
  :root { color-scheme: dark; --ink:#f6f4f2; --muted:#b7b1ab; --line:rgba(255,255,255,.12); --red:#ff2a3a; --panel:rgba(255,255,255,.045); }
  * { box-sizing: border-box; }
  body { margin:0; color:var(--ink); background:radial-gradient(720px 260px at 0 0, rgba(255,42,58,.4), transparent 58%), radial-gradient(680px 240px at 100% 0, rgba(255,42,58,.22), transparent 60%), #070709; font-family:"Avenir Next","Segoe UI",sans-serif; line-height:1.5; }
  a { color:inherit; }
  header.top { position:sticky; top:0; z-index:4; display:flex; justify-content:space-between; gap:16px; align-items:center; padding:16px 5vw; background:rgba(7,7,9,.82); backdrop-filter:blur(18px); border-bottom:1px solid rgba(255,42,58,.28); }
  .brand { display:flex; align-items:center; letter-spacing:.08em; font-size:14px; text-decoration:none; font-weight:650; gap:10px; }
  .brand img { height:36px; width:auto; display:block; background:transparent; border-radius:0; box-shadow:none; }
  .brand small { display:block; letter-spacing:.16em; color:var(--muted); font-size:10px; margin-top:3px; font-weight:500; }
  .brand em { color:var(--red); font-style:normal; }
  nav { display:flex; gap:18px; align-items:center; }
  nav a { text-decoration:none; color:var(--muted); }
  .btn { background:linear-gradient(180deg,#ff3144,#9f1224); color:#fff; text-decoration:none; border:0; border-radius:16px; padding:12px 18px; display:inline-block; font:inherit; cursor:pointer; box-shadow:0 0 18px rgba(255,42,58,.35); }
  .btn.quiet { background:transparent; color:var(--ink); border:1px solid var(--line); box-shadow:none; }
  .actions { display:flex; gap:12px; flex-wrap:wrap; margin:22px 0; }
  main { padding:0 5vw 80px; }
  .hero { display:grid; grid-template-columns:1.05fr .95fr; gap:48px; align-items:center; padding:64px 0 28px; }
  .kicker { letter-spacing:.18em; text-transform:uppercase; color:var(--red); font-size:12px; margin:0 0 12px; }
  .status { display:inline-flex; align-items:center; gap:8px; border:1px solid var(--line); border-radius:999px; padding:6px 12px; color:var(--muted); font-size:12px; letter-spacing:.12em; }
  .pulse { width:8px; height:8px; border-radius:50%; background:#3ddc84; box-shadow:0 0 12px #3ddc84; }
  h1 { font-size:clamp(40px, 5.4vw, 68px); line-height:.96; letter-spacing:-.045em; margin:14px 0 16px; font-weight:560; }
  h2 { font-size:clamp(28px, 3vw, 42px); letter-spacing:-.035em; margin:0 0 8px; font-weight:560; }
  .lead { font-size:18px; color:var(--muted); max-width:48ch; }
  .section { padding:56px 0; border-top:1px solid var(--line); }
  .grid, .price, .methods { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
  .methods { grid-template-columns:repeat(3, 1fr); margin-top:22px; }
  .card, .price article, .method { background:var(--panel); border:1px solid var(--line); border-radius:24px; padding:22px; backdrop-filter:blur(16px); }
  .method span, .tiles span, .demo-kicker { display:block; color:var(--muted); letter-spacing:.12em; text-transform:uppercase; font-size:12px; }
  .method strong { display:block; font-size:28px; margin:16px 0 6px; letter-spacing:-.03em; }
  .method:first-child { box-shadow:inset 0 0 0 1px rgba(159,29,45,.65); }
  .device { background:linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,.02)); border:1px solid var(--line); border-radius:36px; padding:16px; box-shadow:0 30px 80px rgba(0,0,0,.35); }
  .device-bar { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:12px; letter-spacing:.14em; color:var(--muted); padding:6px 8px 12px; }
  .visor { position:relative; height:280px; border-radius:28px; overflow:hidden; background:radial-gradient(circle at 50% 42%, rgba(159,29,45,.28), #141416 62%); }
  .mesh { width:100%; height:100%; }
  .scan { position:absolute; left:12%; right:12%; height:2px; background:linear-gradient(90deg, transparent, #fff, transparent); box-shadow:0 0 18px #fff; animation:scan 2.2s ease-in-out infinite alternate; }
  .demo-copy { padding:8px 8px 4px; }
  .demo-copy h3 { font-size:34px; letter-spacing:-.04em; margin:8px 0; }
  .chip { display:inline-block; margin-top:8px; border:1px solid var(--line); border-radius:999px; padding:8px 12px; }
  .demo-nav, .stage-nav { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:12px; }
  .demo-nav button, .stage-nav button { font:inherit; color:#fff; background:rgba(255,255,255,.04); border:1px solid var(--line); border-radius:16px; padding:12px 8px; }
  .demo-nav button.on, .stage-nav button.on { background:var(--red); border-color:transparent; }
  .stage { min-height:220px; border-radius:28px; padding:28px; background:#121214; border:1px solid var(--line); position:relative; overflow:hidden; }
  .stage .scan { top:30%; }
  .bars { display:flex; align-items:end; gap:8px; height:120px; margin-top:18px; }
  .bars span { flex:1; background:var(--red); border-radius:8px 8px 0 0; display:block; }
  .price { grid-template-columns:1.2fr .8fr; gap:16px; }
  .price article { position:relative; overflow:hidden; }
  .price article.featured { border-color:rgba(255,42,58,.55); box-shadow:0 0 40px rgba(255,42,58,.18), inset 0 0 0 1px rgba(255,42,58,.35); }
  .price .tag { display:inline-block; margin:0 0 12px; padding:4px 10px; border:1px solid rgba(61,220,132,.45); border-radius:999px; color:#d7ffea; font-size:11px; letter-spacing:.14em; text-transform:uppercase; }
  .price strong { display:block; font-size:clamp(34px, 4vw, 48px); letter-spacing:-.05em; margin:8px 0; }
  .price .dual { color:var(--muted); font-size:15px; margin:0 0 12px; }
  .price .spec { display:grid; gap:8px; margin-top:18px; padding:0; list-style:none; }
  .price .spec li { display:flex; gap:10px; align-items:flex-start; color:var(--muted); font-size:14px; }
  .price .spec li::before { content:""; width:6px; height:6px; margin-top:8px; border-radius:50%; background:var(--red); box-shadow:0 0 10px var(--red); flex:0 0 auto; }
  .mono-price { font-variant-numeric:tabular-nums; letter-spacing:-.03em; }
  form { display:grid; gap:12px; max-width:680px; }
  label { display:grid; gap:6px; }
  input, select, textarea { font:inherit; padding:12px 14px; border:1px solid var(--line); border-radius:12px; background:rgba(0,0,0,.35); color:var(--ink); }
  fieldset { border:1px solid var(--line); border-radius:16px; }
  .error { color:#f0c2c6; }
  .foot { color:var(--muted); font-size:13px; padding:8px 5vw 32px; }
  .review-actions { display:grid; gap:8px; }
  .review-actions .btn { text-align:center; }
  @keyframes scan { from { top:16%; } to { top:78%; } }
  @media (max-width:860px) {
    header.top, main { padding-left:16px; padding-right:16px; }
    nav a:not(.btn) { display:none; }
    nav { gap:8px; }
    .hero, .grid, .price, .methods { grid-template-columns:1fr; }
    .hero { padding-top:28px; }
    h1 { font-size:40px; }
    .actions .btn, .btn { width:100%; text-align:center; }
    .methods { grid-template-columns:1fr 1fr; }
  }
`;

const landingStyle = `
  :root { color-scheme: dark; --ink:#f6f4f2; --muted:#9e978f; --line:rgba(255,255,255,.12); --red:#ff2a3a; --bg:#070709; }
  * { box-sizing: border-box; }
  body { margin:0; color:var(--ink); background:var(--bg); font-family:"Avenir Next","Segoe UI",sans-serif; line-height:1.45; overflow-x:hidden; }
  a { color:inherit; text-decoration:none; }
  .top { position:fixed; inset:0 0 auto; z-index:6; display:flex; justify-content:space-between; align-items:center; padding:18px 5vw; background:linear-gradient(180deg, rgba(7,7,9,.88), transparent); }
  .brand { display:flex; align-items:center; }
  .brand img { height:42px; width:auto; display:block; background:transparent; }
  .nav { display:flex; gap:10px; align-items:center; }
  .btn { background:linear-gradient(180deg,#ff3144,#9f1224); color:#fff; border:0; border-radius:16px; padding:12px 18px; font:inherit; display:inline-block; box-shadow:0 0 20px rgba(255,42,58,.35); cursor:pointer; }
  .btn.quiet { background:transparent; border:1px solid rgba(255,255,255,.2); box-shadow:none; }
  .hero {
    min-height:100vh; min-height:100dvh; display:grid; place-items:end start; padding:0;
    position:relative; isolation:isolate;
    background:
      radial-gradient(900px 420px at 70% 35%, rgba(255,42,58,.28), transparent 58%),
      radial-gradient(700px 380px at 15% 80%, rgba(255,42,58,.12), transparent 55%),
      linear-gradient(180deg, #0a0a0c 0%, #070709 55%, #050506 100%);
  }
  .hero-plane { position:absolute; inset:0; z-index:0; overflow:hidden; pointer-events:none; }
  .hero-plane svg { position:absolute; width:min(92vw, 720px); height:auto; right:-4vw; top:8vh; opacity:.9; filter:drop-shadow(0 0 40px rgba(255,42,58,.25)); animation:float 7s ease-in-out infinite; }
  .scan { position:absolute; left:18%; right:18%; height:2px; background:linear-gradient(90deg, transparent, #fff, transparent); box-shadow:0 0 22px #fff; animation:scan 2.4s ease-in-out infinite alternate; }
  .pointer { fill:var(--red); filter:drop-shadow(0 0 8px var(--red)); animation:pulse 1.8s ease-in-out infinite; }
  .hero-copy { position:relative; z-index:2; padding:22vh 5vw 12vh; max-width:38rem; }
  .hero-mark { margin:0 0 18px; font-size:clamp(42px, 8vw, 92px); letter-spacing:.02em; font-weight:650; line-height:.9; }
  .hero-mark em { color:var(--red); font-style:normal; }
  .hero-copy h1 { margin:0 0 14px; font-size:clamp(28px, 4.2vw, 44px); font-weight:560; letter-spacing:-.035em; line-height:1.05; max-width:16ch; }
  .hero-copy p { margin:0; color:var(--muted); font-size:17px; max-width:34ch; }
  .actions { display:flex; gap:12px; flex-wrap:wrap; margin-top:28px; }
  .strip { display:flex; gap:28px; flex-wrap:wrap; padding:28px 5vw; border-top:1px solid var(--line); color:var(--muted); font-size:13px; letter-spacing:.14em; text-transform:uppercase; }
  .strip strong { display:block; margin-top:6px; color:var(--ink); font-size:18px; letter-spacing:-.02em; text-transform:none; font-weight:560; }
  .section { padding:72px 5vw; border-top:1px solid var(--line); }
  .section h2 { margin:0 0 10px; font-size:clamp(28px, 3.4vw, 40px); letter-spacing:-.03em; font-weight:560; max-width:16ch; }
  .section .one { margin:0 0 28px; color:var(--muted); max-width:40ch; }
  .flow { display:grid; grid-template-columns:repeat(4, 1fr); gap:0; }
  .flow article { padding:22px 18px 22px 0; border-right:1px solid var(--line); }
  .flow article:last-child { border-right:0; padding-right:0; }
  .flow span { display:block; color:var(--red); letter-spacing:.16em; font-size:11px; margin-bottom:10px; }
  .flow strong { display:block; font-size:22px; letter-spacing:-.03em; font-weight:560; }
  .flow.steps p { margin:10px 0 0; color:var(--muted); font-size:14px; line-height:1.45; max-width:28ch; }
  .privacy-note { margin:28px 0 0; color:var(--muted); font-size:14px; max-width:54ch; }
  .privacy-note a { color:#fff; text-decoration:underline; text-underline-offset:3px; }
  .price { display:grid; grid-template-columns:1.15fr .85fr; gap:18px; }
  .price article { border:1px solid var(--line); border-radius:28px; padding:28px; background:rgba(255,255,255,.03); }
  .price article.featured { border-color:rgba(255,42,58,.5); box-shadow:0 0 48px rgba(255,42,58,.14); }
  .price .tag { display:inline-block; margin:0 0 12px; color:#d7ffea; border:1px solid rgba(61,220,132,.4); border-radius:999px; padding:4px 10px; font-size:11px; letter-spacing:.14em; text-transform:uppercase; }
  .price .kicker { margin:0; color:var(--red); letter-spacing:.16em; text-transform:uppercase; font-size:12px; }
  .price strong { display:block; margin:10px 0 6px; font-size:clamp(36px, 5vw, 52px); letter-spacing:-.05em; font-variant-numeric:tabular-nums; }
  .price .dual { color:var(--muted); margin:0 0 16px; }
  .price .spec { list-style:none; margin:0; padding:0; display:grid; gap:8px; color:var(--muted); font-size:14px; }
  .price .spec li { display:flex; gap:10px; }
  .price .spec li::before { content:""; width:6px; height:6px; margin-top:8px; border-radius:50%; background:var(--red); box-shadow:0 0 10px var(--red); flex:0 0 auto; }
  .close { padding:80px 5vw 96px; border-top:1px solid var(--line); display:flex; justify-content:space-between; gap:24px; align-items:end; flex-wrap:wrap; }
  .close h2 { margin:0; font-size:clamp(32px, 5vw, 56px); letter-spacing:-.04em; font-weight:560; max-width:10ch; }
  .foot { color:var(--muted); font-size:13px; padding:0 5vw 28px; }
  @keyframes scan { from { top:18%; } to { top:72%; } }
  @keyframes float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-14px); } }
  @keyframes pulse { 0%,100% { opacity:.55; } 50% { opacity:1; } }
  @media (max-width:860px) {
    .top { padding-top:calc(14px + env(safe-area-inset-top, 0px)); }
    .top, .hero-copy, .strip, .section, .close, .foot { padding-left:18px; padding-right:18px; }
    .hero-plane svg { right:-18vw; top:4vh; width:110vw; opacity:.55; }
    .hero-copy { padding-top:28vh; padding-bottom:10vh; }
    .flow, .price { grid-template-columns:1fr; }
    .flow article { border-right:0; border-bottom:1px solid var(--line); padding:18px 0; }
    .flow.steps p { max-width:none; }
    .actions .btn { width:100%; text-align:center; }
    .nav .btn.quiet:first-child { display:none; }
  }
`;

export function privacyPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#070709"><title>Privacy &amp; capacity · ${BRAND.product}</title><style>${landingStyle}
    .doc { max-width:720px; margin:0 auto; padding:120px 5vw 80px; }
    .doc h1 { margin:0 0 12px; font-size:clamp(32px, 5vw, 48px); letter-spacing:-.04em; }
    .doc h2 { margin:36px 0 10px; font-size:22px; letter-spacing:-.02em; }
    .doc p, .doc li { color:var(--muted); font-size:16px; line-height:1.55; }
    .doc ul { padding-left:1.2em; }
    .doc .print { margin-top:28px; }
    @media print {
      .top, .print, .foot { display:none !important; }
      body { background:#fff; color:#111; }
      .doc { padding:24px; } .doc p, .doc li { color:#333; }
    }
  </style></head><body>
    <header class="top">
      <a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="42" alt="${BRAND.product}"></a>
      <nav class="nav"><a class="btn quiet" href="/">Home</a><a class="btn" href="/signup">Register</a></nav>
    </header>
    <main class="doc">
      <p class="eyebrow" style="color:var(--red);letter-spacing:.16em;text-transform:uppercase;font-size:12px;margin:0 0 10px;">Documentation</p>
      <h1>Privacy, biometrics &amp; scale</h1>
      <p>Clok It is an identity-powered proof-of-action platform by ${BRAND.company}. This page is the customer-facing record of how faces, capacity, and audit work. Print it or save as PDF from your browser.</p>
      <p class="print"><button class="btn" type="button" onclick="window.print()">Print / Save PDF</button></p>

      <h2>1. How clocking works</h2>
      <ul>
        <li><strong style="color:#fff">Enroll</strong> — company admins add people, issue NFC/QR/PIN, and may enroll a face after consent.</li>
        <li><strong style="color:#fff">Station</strong> — a tablet or kiosk on site accepts face, NFC, QR, or PIN.</li>
        <li><strong style="color:#fff">Action</strong> — clock in/out, visitor zone entry, job evidence, or asset handover writes an append-only record.</li>
        <li><strong style="color:#fff">Report</strong> — hours and estimated net per person export as branded HTML or PDF.</li>
      </ul>

      <h2>2. We do not keep a shared face gallery</h2>
      <p>Face matching uses protected biometric templates (mathematical descriptors), not a long-term public photo album. Templates stay isolated to your company tenant. There is no cross-company biometric search.</p>
      <p>Under POPIA, biometric templates are still sensitive special personal information even when the original photograph is not kept as the primary store. Consent is required for face enrollment. Tag, PIN, NFC, and QR remain available as non-biometric paths.</p>

      <h2>3. How many faces can it handle?</h2>
      <p>Matching uses a tenant-filtered vector index to shortlist candidates, then scores those candidates locally. Practical guidance:</p>
      <ul>
        <li><strong style="color:#fff">Hundreds to low thousands of enrolled people per company</strong> is the designed operating range with the current Vectorize shortlist path.</li>
        <li>In-process classifier benches exist at 100 / 1,000 / 5,000 synthetic templates. That is an engineering gate, not a marketing claim for one million faces.</li>
        <li><strong style="color:#fff">One million faces in a single shared gallery is not supported</strong> and is not how Clok It is built — each company is isolated, and full database fallback scans do not scale to that size.</li>
        <li>Product seat plans currently target hundreds of employees per workspace; raise capacity with Red Face when you need a larger enterprise deployment.</li>
      </ul>
      <p>Confusion between people is controlled by thresholds and tenant filters: a match must clear a distance gate, and candidates never include another company’s templates.</p>

      <h2>4. Audit, consent &amp; erasure</h2>
      <p>Sensitive operational history is append-only. In the workspace <strong style="color:#fff">Audit</strong> desk, managers can browse events and add corrective notes that reference a prior row. Historical evidence is not silently rewritten.</p>
      <ul>
        <li><strong style="color:#fff">Withdraw face consent</strong> — deactivates biometric templates; NFC, QR, and PIN still work.</li>
        <li><strong style="color:#fff">Retention</strong> — companies set biometric retention days under Settings → Trust ops.</li>
        <li><strong style="color:#fff">Erasure</strong> — scrubs identity fields and credentials for a person; attendance and audit rows remain as evidence.</li>
      </ul>

      <h2>5. Contact</h2>
      <p>Questions on processing, retention, or deletion: <a href="mailto:${BRAND.supportEmail}">${BRAND.supportEmail}</a> · ${BRAND.company} · ${BRAND.siteName}</p>
    </main>
    <p class="foot">© Red Face (Pty) Ltd. Licensed software.</p>
  </body></html>`;
}

export function unsubscribePage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#070709"><title>Unsubscribe · ${BRAND.product}</title><style>${landingStyle}</style></head><body>
    <header class="top">
      <a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="42" alt="${BRAND.product}"></a>
      <nav class="nav"><a class="btn quiet" href="/">Home</a><a class="btn" href="/signup">Register</a></nav>
    </header>
    <main class="doc" style="max-width:560px;margin:48px auto;padding:0 22px 48px;">
      <p class="eyebrow" style="color:var(--red);letter-spacing:.16em;text-transform:uppercase;font-size:12px;margin:0 0 10px;">Email preferences</p>
      <h1>Unsubscribe</h1>
      <p>You can stop Clok It product introduction emails from Red Face at any time.</p>
      <p>Email <a href="mailto:${BRAND.supportEmail}?subject=Unsubscribe%20Clok%20It">${BRAND.supportEmail}</a> with subject <strong>Unsubscribe Clok It</strong>, or reply <strong>unsubscribe</strong> to the message you received. We will not send you further marketing about Clok It.</p>
      <p class="row" style="margin-top:22px"><a class="btn" href="mailto:${BRAND.supportEmail}?subject=Unsubscribe%20Clok%20It">Email to unsubscribe</a><a class="btn quiet" href="/">Back to Clok It</a></p>
    </main>
    <p class="foot">© Red Face (Pty) Ltd. Licensed software.</p>
  </body></html>`;
}

export function landingPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#070709"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="manifest" href="/manifest.webmanifest"><title>${BRAND.product}</title><style>${landingStyle}</style></head><body>
    <header class="top">
      <a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="42" alt="${BRAND.product}"></a>
      <nav class="nav"><a class="btn quiet" href="/privacy">Privacy</a><a class="btn quiet" href="/login">Login</a><a class="btn" href="/signup">Register</a></nav>
    </header>
    <section class="hero">
      <div class="hero-plane" aria-hidden="true">
        <svg viewBox="0 0 200 240">
          <ellipse cx="100" cy="108" rx="48" ry="64" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>
          <path d="M60 102 Q78 92 92 102" fill="none" stroke="#fff" stroke-width="1.1"/>
          <path d="M108 102 Q122 92 140 102" fill="none" stroke="#fff" stroke-width="1.1"/>
          <path d="M100 110 V142" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.1"/>
          <path d="M82 158 Q100 172 118 158" fill="none" stroke="#fff" stroke-width="1.1"/>
          <path d="M68 74 Q100 52 132 74" fill="none" stroke="rgba(255,42,58,.95)" stroke-width="1.3"/>
          <circle class="pointer" cx="78" cy="106" r="3"/><circle class="pointer" cx="122" cy="106" r="3"/>
          <circle class="pointer" cx="100" cy="148" r="2.5"/>
        </svg>
        <span class="scan"></span>
      </div>
      <div class="hero-copy">
        <p class="hero-mark">CLOK <em>IT</em></p>
        <h1>Face Clock that proves who showed up.</h1>
        <p>Live face scan with red detection pointers that turn green on success. NFC, QR and PIN stay as backups — Face Clock is the core.</p>
        <div class="actions"><a class="btn" href="/signup">Register your business</a><a class="btn quiet" href="#face-clock">See Face Clock</a></div>
      </div>
    </section>
    <div class="strip" aria-hidden="true">
      <div>Face Clock<strong id="beat-face">Scan</strong></div>
      <div>NFC<strong id="beat-nfc">Tap</strong></div>
      <div>QR<strong id="beat-qr">Scan</strong></div>
      <div>Record<strong id="beat-time">--:--</strong></div>
    </div>
    <section class="section" id="face-clock">
      <h2>Face Clock is essential.</h2>
      <p class="one">Clok It is built around live face recognition at the station — blink match, red pointers while scanning, green on success. That is the main clocking experience customers buy.</p>
      <div class="flow steps">
        <article><span>01</span><strong>Register the face</strong><p>After consent, enroll each person’s face template in your company only. No shared gallery across businesses.</p></article>
        <article><span>02</span><strong>Scan on the station</strong><p>The tablet runs Face Clock on the floor. Red detection pointers guide the scan; green confirms the match.</p></article>
        <article><span>03</span><strong>Prove the action</strong><p>Clock in or out with Face Clock first. NFC, QR or PIN remain available when the camera cannot be used.</p></article>
        <article><span>04</span><strong>Report with identity</strong><p>Attendance, jobs and handovers stay tied to the same person. Export branded HTML or PDF. History is append-only.</p></article>
      </div>
      <p class="privacy-note">Biometric templates stay inside your company tenant under POPIA. Face Clock is the primary path; tag, PIN and QR are the backups. <a href="/privacy">Read privacy &amp; capacity</a>.</p>
    </section>
    <section class="section" id="how">
      <h2>How the workspace runs.</h2>
      <p class="one">From Face Clock enrollment to payroll-ready reports — one identity record across Workforce, Access and Verify.</p>
      <div class="flow steps">
        <article><span>01</span><strong>Enroll people</strong><p>Add employees, register Face Clock with consent, then issue NFC/QR/PIN as backup. Visitors get temporary QR passes.</p></article>
        <article><span>02</span><strong>Open a station</strong><p>Put a tablet on the floor. Face Clock is the lead method; link a site and zone when you need access control too.</p></article>
        <article><span>03</span><strong>Prove the action</strong><p>Clock with Face Clock. Fall back to NFC, QR or PIN if needed. Jobs, visitors and asset handovers write the same identity record.</p></article>
        <article><span>04</span><strong>Report hours</strong><p>Attendance becomes estimated hours and net pay per person. Export branded HTML or PDF. Nothing rewrites past events silently.</p></article>
      </div>
    </section>
    <section class="section" id="pricing">
      <h2>Setup unlocks it.</h2>
      <p class="one">Pay once for up to ${PRICING.includedSeats} employees. Monthly maintenance is compulsory. Add people and the monthly fee rises at ${PRICING.perSeatZar} each.</p>
      <div class="price">
        <article class="featured">
          <span class="tag">Required</span>
          <p class="kicker">Business setup</p>
          <strong>${PRICING.setupZar}</strong>
          <p class="dual">${PRICING.setupUsd} · one-time · ${PRICING.includedSeats} employees</p>
          <ul class="spec">${packageIncludesHtml(escapeHtml)}</ul>
        </article>
        <article>
          <span class="tag">Compulsory</span>
          <p class="kicker">Monthly maintenance</p>
          <strong>${PRICING.subZar}</strong>
          <p class="dual">${PRICING.subUsd} / mo · ${PRICING.includedSeats} × ${PRICING.perSeatZar}</p>
          <ul class="spec">
            <li>Compulsory while the workspace is live</li>
            <li>Rises by ${PRICING.perSeatZar} for each employee above ${PRICING.includedSeats}</li>
            <li>NFC access card, business card, and review card in the package</li>
            <li>Extra NFC cards at ${PRICING.cardZar}</li>
            <li>Red Face accounts complimentary</li>
          </ul>
        </article>
      </div>
    </section>
    <section class="close">
      <h2>Put a station on the floor.</h2>
      <a class="btn" href="/signup">Register your business</a>
    </section>
    <p class="foot">© Red Face (Pty) Ltd. Licensed software.</p>
    <script>
      const beats = [
        ["Scan", "Tap", "Code"],
        ["Match", "Ready", "PIN"],
        ["In", "Held", "Out"]
      ];
      let i = 0;
      const face = document.querySelector("#beat-face");
      const nfc = document.querySelector("#beat-nfc");
      const qr = document.querySelector("#beat-qr");
      const clock = document.querySelector("#beat-time");
      function tick() {
        const row = beats[i % beats.length];
        face.textContent = row[0];
        nfc.textContent = row[1];
        qr.textContent = row[2];
        clock.textContent = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit" }).format(new Date());
        i += 1;
      }
      tick();
      setInterval(tick, 2200);
    </script>
  </body></html>`;
}

export function signupPage({ error = "", values = {} } = {}) {
  const industries = INDUSTRIES.map((industry) => `<option ${values.industry === industry ? "selected" : ""}>${escapeHtml(industry)}</option>`).join("");
  const sole = values.businessType === "sole";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Register your business</title><style>${publicStyle}
    .review-box { margin:22px 0; padding:22px; border-radius:24px; border:1px solid var(--line); background:var(--panel); }
    .review-box dl { display:grid; grid-template-columns:140px 1fr; gap:10px 16px; margin:0; }
    .review-box dt { color:var(--muted); } .review-box dd { margin:0; }
    .step-note { color:var(--muted); font-size:14px; }
  </style></head><body>
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="36" alt="${BRAND.product}"></a><nav><a class="btn quiet" href="/login">Business login</a></nav></header>
    <main>
      <p class="kicker">Business onboarding</p>
      <h1>Register your business</h1>
      <p class="lead">Owner or authorised representative only. After email verification you pay business setup (${setupProductLabel()}) for up to ${PRICING.includedSeats} employees, then compulsory monthly maintenance (${subscriptionProductLabel()}). Package includes an NFC access card, business card, and Google review card, plus QR clock-in and monthly time/salary reports. Add more employees and monthly rises at ${PRICING.perSeatZar} each. Red Face internal accounts stay complimentary.</p>
      ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
      <form id="signup-form" method="post" action="/signup" enctype="multipart/form-data">
        <section id="signup-edit">
        <p class="step-note">Step 1 of 2 · Fill in the details</p>
        <h2>Business</h2>
        <label>Registered or legal name<input name="companyName" required value="${escapeHtml(values.companyName ?? "")}"></label>
        <label>Trading name<input name="tradingName" value="${escapeHtml(values.tradingName ?? "")}"></label>
        <fieldset><legend>Business type</legend>
          <label><input type="radio" name="businessType" value="cipc" ${sole ? "" : "checked"}> CIPC-registered company</label>
          <label><input type="radio" name="businessType" value="sole" ${sole ? "checked" : ""}> Sole proprietor or informal business</label>
        </fieldset>
        <label>CIPC registration number<input name="registrationNumber" value="${escapeHtml(values.registrationNumber ?? "")}" placeholder="Required for a CIPC company"></label>
        <label>Industry<select name="industry">${industries}</select></label>
        <label>Physical address<textarea name="address" required>${escapeHtml(values.address ?? "")}</textarea></label>
        <label>Business phone<input name="phone" required value="${escapeHtml(values.phone ?? "")}"></label>
        <label>About how many employees?<input name="employeeEstimate" inputmode="numeric" value="${escapeHtml(values.employeeEstimate ?? "")}"></label>
        <h2>Owner</h2>
        <label>Full legal name<input name="ownerName" required value="${escapeHtml(values.ownerName ?? "")}"></label>
        <label>South African ID or passport<input name="ownerId" required value="${escapeHtml(values.ownerId ?? "")}"></label>
        <label>Email<input name="email" type="email" required value="${escapeHtml(values.email ?? "")}"></label>
        <label>Password<input name="password" type="password" required minlength="8"></label>
        <h2>Documents</h2>
        <p>PDF, JPG, or PNG. Stored privately and opened only for this review.</p>
        <label>CIPC certificate, or identity and proof of the business for a sole proprietor<input type="file" name="registration" accept="application/pdf,image/jpeg,image/png" required></label>
        <label>Proof of business address<input type="file" name="addressProof" accept="application/pdf,image/jpeg,image/png"></label>
        <label>Proof of authority, if you are not the owner<input type="file" name="authority" accept="application/pdf,image/jpeg,image/png"></label>
        <fieldset><legend>Commercial package</legend>
          <label><input type="radio" name="plan" value="business" checked> Setup ${setupProductLabel()} (up to ${PRICING.includedSeats} employees) + compulsory monthly ${subscriptionProductLabel()}. Includes NFC access card, business card, Google review card, QR clock-in, and monthly reports. Extra seats add ${PRICING.perSeatZar} / mo each. Paid on Paystack after email verification. Red Face accounts are complimentary.</label>
        </fieldset>
        <label><input type="checkbox" name="terms" value="on" required> I am the owner or I have authority to register this business. I accept that employee face templates are used only for attendance, with notice, and that a tag or PIN is available.</label>
        <p><button class="btn" type="button" id="signup-review-btn">Review before sending</button></p>
        </section>
        <section id="signup-review" class="review-box" hidden>
          <p class="step-note">Step 2 of 2 · Pause and check</p>
          <h2>Review your application</h2>
          <p class="lead">Fix anything that looks wrong before we email the verification link to the owner address.</p>
          <dl id="signup-review-list"></dl>
          <p class="actions"><button class="btn quiet" type="button" id="signup-edit-btn">Go back and fix</button> <button class="btn" type="submit">Confirm and send verification email</button></p>
        </section>
      </form>
    </main>
    <p class="foot">© Red Face (Pty) Ltd. Licensed software.</p>
    <script>
      const form = document.querySelector("#signup-form");
      const edit = document.querySelector("#signup-edit");
      const review = document.querySelector("#signup-review");
      const list = document.querySelector("#signup-review-list");
      const val = (name) => form.elements[name]?.value?.trim?.() || "";
      const fileName = (name) => form.elements[name]?.files?.[0]?.name || "Not attached";
      document.querySelector("#signup-review-btn").onclick = () => {
        if (!form.reportValidity()) return;
        const type = val("businessType") === "sole" ? "Sole proprietor" : "CIPC company";
        list.innerHTML = [
          ["Business", val("companyName")],
          ["Trading name", val("tradingName") || "Not set"],
          ["Type", type],
          ["Registration", val("registrationNumber") || "Not set"],
          ["Industry", val("industry")],
          ["Address", val("address")],
          ["Phone", val("phone")],
          ["Employees", val("employeeEstimate") || "Not set"],
          ["Owner", val("ownerName")],
          ["ID / passport", val("ownerId")],
          ["Email for verification", val("email")],
          ["Package", "Setup ${setupProductLabel()} + maintenance ${subscriptionProductLabel()}"],
          ["Includes", "NFC cards, business cards, Google review, QR clock-in, monthly time and salary reports"],
          ["Main document", fileName("registration")],
          ["Address proof", fileName("addressProof")],
          ["Authority proof", fileName("authority")],
        ].map(([k,v]) => "<dt>"+k+"</dt><dd>"+String(v).replace(/[<>&]/g, (c)=>({ '<':'&lt;','>':'&gt;','&':'&amp;' }[c]))+"</dd>").join("");
        edit.hidden = true;
        review.hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      document.querySelector("#signup-edit-btn").onclick = () => {
        review.hidden = true;
        edit.hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    </script>
  </body></html>`;
}

export function holdPage({ user, documents = [], notice = "", pricing = PRICING, complimentary = false } = {}) {
  const status = user.company_status;
  const paid = Boolean(user.paid_at) || complimentary;
  const copy = {
    pending: paid
      ? "Setup is paid. Red Face still needs to verify the business before clocking opens."
      : "Email is in. Pay business setup next, then Red Face verifies and unlocks the workspace.",
    needs_documents: "More documents are needed before the workspace can open.",
    suspended: "This workspace is suspended. Clocking is off.",
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Application status</title><style>${publicStyle}
  .pay-box { margin:22px 0; padding:22px; border-radius:24px; border:1px solid rgba(255,42,58,.45); background:radial-gradient(280px 140px at 0 0, rgba(255,42,58,.22), transparent 70%), var(--panel); }
  .pay-box strong { display:block; font-size:34px; letter-spacing:-.04em; margin:8px 0; }
  .pay-box .spec { display:grid; gap:8px; margin:16px 0; padding:0; list-style:none; }
  .pay-box .spec li { display:flex; gap:10px; align-items:flex-start; color:var(--muted); font-size:14px; }
  .pay-box .spec li::before { content:""; width:6px; height:6px; margin-top:8px; border-radius:50%; background:var(--red); box-shadow:0 0 10px var(--red); flex:0 0 auto; }
  .ok { color:#9be7b8; }
  </style></head><body>
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="36" alt="${BRAND.product}"></a></header>
    <main>
      <p class="kicker">Application pipeline</p>
      <h1>${escapeHtml(user.company_name)}</h1>
      <p class="lead">${copy[status] || "This workspace is not open yet."}</p>
      <p>Status: ${escapeHtml(status)} · Payment: ${paid ? `<span class="ok">cleared</span>` : "required"}</p>
      ${notice ? `<p class="ok">${escapeHtml(notice)}</p>` : ""}
      ${user.review_note ? `<p>${escapeHtml(user.review_note)}</p>` : ""}
      ${paid ? "" : `<section class="pay-box">
        <p class="kicker">Paystack checkout</p>
        <strong>${escapeHtml(pricing.setupZar)}</strong>
        <p class="lead">${escapeHtml(pricing.setupUsd)} USD · one-time business setup</p>
        <p>Covers up to ${PRICING.includedSeats} employees. Package includes NFC access card, business card, and Google review card, plus QR clock-in. Monthly maintenance is compulsory (${PRICING.subZar} for ${PRICING.includedSeats} seats = ${PRICING.perSeatZar} each). Pay via Paystack, then Red Face verifies and opens live stations.</p>
        <ul class="spec">${PACKAGE_INCLUDES.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
        <form method="post" action="/app/billing/checkout"><input type="hidden" name="kind" value="setup"><button class="btn" type="submit">Pay ${escapeHtml(pricing.setupZar)} with Paystack</button></form>
      </section>`}
      ${complimentary ? `<p class="ok">Red Face complimentary access. No setup charge.</p>` : ""}
      <h2>Documents received</h2>
      <ul>${documents.map((item) => `<li>${escapeHtml(item.kind)} · ${escapeHtml(item.filename)}</li>`).join("") || "<li>None yet.</li>"}</ul>
      <form method="post" action="/app/verification-documents" enctype="multipart/form-data">
        <label>Send another document<input type="file" name="extra" accept="application/pdf,image/jpeg,image/png" required></label>
        <button class="btn" type="submit">Upload</button>
      </form>
      <form method="post" action="/logout"><button class="btn quiet" type="submit">Sign out</button></form>
    </main>
  </body></html>`;
}

export function adminGate({ sent = false, error = "", email = "info@redface.co.za" } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Platform admin</title><style>${publicStyle}</style></head><body>
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="36" alt="${BRAND.product}"></a><nav><a class="btn quiet" href="/login">Company login</a></nav></header>
    <main>
      <p class="kicker">Platform only</p>
      <h1>Approve businesses</h1>
      <p class="lead">This is the Red Face platform desk. It is separate from company login. Use the email link to open approvals. Your company workspace still uses Business login at /login.</p>
      ${sent ? `<p>The platform sign-in link is on its way to ${escapeHtml(email)}.</p>` : ""}
      ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
      <form method="post" action="/admin/login"><button class="btn" type="submit">Email platform sign-in link</button></form>
      <p class="lead" style="margin-top:22px">Company owners with employees sign in here: <a href="/login">Business login</a></p>
    </main>
  </body></html>`;
}

export function reviewPage({ applications, documentsByCompany, incidents = [], error = "", notice = "", email = "info@redface.co.za" } = {}) {
  const cards = applications.filter((item) => item.status !== "active").map((item) => {
    const docs = documentsByCompany[item.id] ?? [];
    const verified = Boolean(item.email_verified_at);
    const paid = Boolean(item.paid_at);
    const idLooksLikeEmail = String(item.owner_id_number || "").includes("@");
    const submitted = item.created_at ? item.created_at.slice(0, 16).replace("T", " ") : "";
    return `<article class="card"><h3>${escapeHtml(item.name)}</h3>
      <p><span class="pill">${escapeHtml(item.business_type || "company")}</span>
         <span class="pill">${escapeHtml(item.status)}</span>
         <span class="pill ${verified ? "ok" : "warn"}">${verified ? "email verified" : "email not verified"}</span>
         <span class="pill ${paid ? "ok" : "warn"}">${paid ? "setup paid" : "setup unpaid"}</span></p>
      <p>${escapeHtml(item.email)}${submitted ? ` · submitted ${escapeHtml(submitted)}` : ""}</p>
      <p>${escapeHtml(item.registration_number || "No CIPC number")} · ${escapeHtml(item.address || "")}</p>
      <p>Owner ${escapeHtml(item.full_name)} · ID ${escapeHtml(item.owner_id_number || "not supplied")}${idLooksLikeEmail ? " <span class=\"warn\">(looks like an email; ask for the SA ID / passport)</span>" : ""} · about ${escapeHtml(item.employee_estimate || "-")} people</p>
      ${verified ? "" : `<p class="warn">Approve stays locked until the owner verifies email, or you mark it verified after you confirm identity.</p>`}
      ${paid ? "" : `<p class="warn">Setup payment outstanding (${setupProductLabel()}). Approve stays locked until Paystack clears.</p>`}
      <ul>${docs.map((doc) => `<li><a href="/admin/documents/${doc.id}">${escapeHtml(doc.kind)} · ${escapeHtml(doc.filename)}</a></li>`).join("") || "<li>No documents</li>"}</ul>
      <form method="post" action="/admin/companies/${item.id}">
        <label>Note<textarea name="note" placeholder="Optional note for the owner"></textarea></label>
        <div class="review-actions">
          ${verified ? "" : `<button class="btn quiet" name="action" value="resend_verify">Resend verification</button>
          <button class="btn quiet" name="action" value="mark_verified">Mark email verified</button>`}
          <button class="btn" name="action" value="approve"${verified && paid ? "" : ` disabled title="${verified ? "Setup payment required" : "Verify email first"}"`}>Approve</button>
          <button class="btn quiet" name="action" value="request">Request documents</button>
          <button class="btn quiet" name="action" value="reject">Reject</button>
          ${item.status === "suspended" ? `<button class="btn quiet" name="action" value="reactivate">Reactivate</button>` : `<button class="btn quiet" name="action" value="suspend">Suspend</button>`}
        </div>
      </form></article>`;
  }).join("");
  const live = applications.filter((item) => item.status === "active").map((item) => `<li>${escapeHtml(item.name)} <form style="display:inline" method="post" action="/admin/companies/${item.id}"><button name="action" value="suspend">Suspend</button></form></li>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Business review</title><style>${publicStyle}
  .pill{display:inline-block;margin:0 6px 6px 0;padding:2px 8px;border:1px solid #c9c2b8;border-radius:999px;font-size:12px}
  .pill.ok{border-color:#2f6b45;color:#2f6b45}
  .pill.warn,.warn{color:#8a4b12}
  .notice{padding:12px 14px;border:1px solid #2f6b45;background:#f3faf5;margin:0 0 18px}
  button:disabled{opacity:.45;cursor:not-allowed}
  </style></head><body>
    <header class="top"><a class="brand" href="/admin"><img src="${BRAND.logoLargeUrl}" height="36" alt="${BRAND.product}"></a><nav><a class="btn quiet" href="/login">Company workspace</a><form method="post" action="/admin/logout" style="display:inline"><button class="btn quiet" type="submit">Sign out of admin</button></form></nav></header>
    <main>
      <p class="kicker">Platform owner · ${escapeHtml(email)}</p>
      <h1>Business applications</h1>
      <p class="lead">Approvals stay here. Your own company with employees uses Business login and opens /app, not this desk.</p>
      ${notice ? `<p class="notice">${escapeHtml(notice)}</p>` : ""}
      ${error ? `<p class="error">${escapeHtml(error)}</p>` : ""}
      <h2>When something breaks</h2>
      <div class="card">${incidents.map((item) => `<p>${escapeHtml(item.created_at.slice(0, 16).replace("T", " "))} · ${escapeHtml(item.status)} · ${escapeHtml(item.path)} · ${escapeHtml(item.message)}</p>`).join("") || "<p>Nothing has broken.</p>"}</div>
      <div class="grid">${cards || "<p>No applications waiting.</p>"}</div>
      <h2>Open workspaces</h2>
      <ul>${live || "<li>None.</li>"}</ul>
    </main>
  </body></html>`;
}
