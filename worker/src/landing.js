import { BRAND } from "./brand.js";
import { PACKAGE_INCLUDES, PRICING, packageIncludesHtml } from "./pricing.js";

function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const style = `
:root {
  color-scheme: dark;
  --ink:#f6f4f2; --muted:#9e978f; --line:rgba(255,255,255,.12); --red:#ff2a3a; --good:#3ddc84;
  --bg:#070709; --panel:rgba(255,255,255,.04); --panel-2:rgba(255,255,255,.03);
}
* { box-sizing:border-box; }
html { scroll-behavior:smooth; }
body { margin:0; color:var(--ink); background:var(--bg); font-family:"Avenir Next","Segoe UI",sans-serif; line-height:1.45; overflow-x:hidden; }
a { color:inherit; text-decoration:none; }
button { font:inherit; }
body { -webkit-tap-highlight-color:transparent; touch-action:manipulation; }
.mobile-cta { display:none; }
.top { position:fixed; inset:0 0 auto; z-index:8; display:flex; justify-content:space-between; align-items:center; padding:16px 5vw; background:rgba(7,7,9,.72); backdrop-filter:blur(16px); border-bottom:1px solid transparent; transition:border-color .2s ease, background .2s ease; }
.top.scrolled { border-bottom-color:rgba(255,42,58,.28); background:rgba(7,7,9,.9); }
.brand img { height:40px; width:auto; display:block; }
.nav { display:flex; gap:10px; align-items:center; }
.btn { background:linear-gradient(180deg,#ff3144,#9f1224); color:#fff; border:0; border-radius:14px; padding:12px 18px; display:inline-flex; align-items:center; justify-content:center; box-shadow:0 0 20px rgba(255,42,58,.32); cursor:pointer; }
.btn.quiet { background:transparent; border:1px solid rgba(255,255,255,.2); box-shadow:none; color:var(--ink); }
.btn:hover { filter:brightness(1.05); }
.demo-note { margin:0; padding:10px 5vw; background:rgba(255,42,58,.08); border-bottom:1px solid rgba(255,42,58,.22); color:var(--muted); font-size:12px; letter-spacing:.04em; }
.demo-note strong { color:#ffb3ba; font-weight:600; }

.hero {
  min-height:100vh; min-height:100dvh; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);
  gap:36px; align-items:center; padding:110px 5vw 56px;
  position:relative; isolation:isolate;
  background:
    radial-gradient(900px 420px at 78% 28%, rgba(255,42,58,.26), transparent 58%),
    radial-gradient(640px 360px at 8% 80%, rgba(255,42,58,.1), transparent 55%),
    linear-gradient(180deg,#0a0a0c 0%,#070709 60%,#050506 100%);
}
.hero-copy { position:relative; z-index:2; max-width:34rem; }
.hero-mark { margin:0 0 18px; font-size:clamp(40px, 7vw, 84px); letter-spacing:.02em; font-weight:650; line-height:.9; }
.hero-mark em { color:var(--red); font-style:normal; }
.hero-copy h1 { margin:0 0 14px; font-size:clamp(30px, 4vw, 48px); font-weight:560; letter-spacing:-.04em; line-height:1.02; max-width:12ch; }
.hero-copy .lead { margin:0; color:var(--muted); font-size:17px; max-width:36ch; }
.actions { display:flex; gap:12px; flex-wrap:wrap; margin-top:26px; }

.hero-stage { position:relative; z-index:2; display:grid; gap:14px; }
.stage-row { display:grid; grid-template-columns:1.05fr .95fr; gap:14px; align-items:stretch; }
.panel {
  background:linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.02));
  border:1px solid var(--line); border-radius:22px; padding:14px; backdrop-filter:blur(14px);
  box-shadow:0 24px 60px rgba(0,0,0,.28);
}
.panel-head { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px; color:var(--muted); font-size:11px; letter-spacing:.14em; text-transform:uppercase; }
.live-dot { width:8px; height:8px; border-radius:50%; background:var(--red); box-shadow:0 0 10px var(--red); display:inline-block; margin-right:6px; }
.terminal-live .live-dot { background:var(--good); box-shadow:0 0 10px var(--good); }

.scan-stage {
  position:relative; aspect-ratio:4/3; border-radius:18px; overflow:hidden;
  background:radial-gradient(circle at 50% 42%, rgba(255,42,58,.2), #101014 62%);
  box-shadow:inset 0 0 0 1px rgba(255,42,58,.65);
}
.scan-stage:before, .scan-stage:after { content:""; position:absolute; width:28px; height:28px; border:2px solid var(--red); z-index:3; }
.scan-stage:before { top:12px; left:12px; border-right:0; border-bottom:0; }
.scan-stage:after { right:12px; bottom:12px; border-left:0; border-top:0; }
.face-svg { position:absolute; inset:8% 18% 12%; width:64%; height:80%; margin:auto; opacity:.95; }
.face-svg .outline { fill:none; stroke:rgba(255,255,255,.45); stroke-width:1.2; }
.face-svg .mesh { fill:none; stroke:rgba(255,255,255,.55); stroke-width:1.1; }
.face-svg .guide { fill:none; stroke:rgba(255,42,58,.95); stroke-width:1.3; }
.face-svg .dot { fill:var(--red); filter:drop-shadow(0 0 6px var(--red)); }
.scan-beam { position:absolute; left:14%; right:14%; height:2px; z-index:2; background:linear-gradient(90deg, transparent, #fff, transparent); box-shadow:0 0 18px #fff; opacity:0; }
.scan-label { position:absolute; left:50%; bottom:12px; transform:translateX(-50%); z-index:4; margin:0; padding:6px 10px; border-radius:999px; background:rgba(0,0,0,.55); border:1px solid rgba(255,255,255,.14); font-size:12px; white-space:nowrap; }
.hero-demo[data-phase="idle"] .scan-label { content:"Waiting"; }
.hero-demo[data-phase="detect"] .scan-beam,
.hero-demo[data-phase="map"] .scan-beam,
.hero-demo[data-phase="verify"] .scan-beam { opacity:1; animation:scanY 1.6s ease-in-out infinite alternate; }
.hero-demo[data-phase="detect"] .dot { animation:pulse 1.2s ease-in-out infinite; }
.hero-demo[data-phase="map"] .mesh { stroke:#fff; }
.hero-demo[data-phase="success"] .dot { fill:var(--good); filter:drop-shadow(0 0 8px var(--good)); }
.hero-demo[data-phase="success"] .scan-stage { box-shadow:inset 0 0 0 1px rgba(61,220,132,.8), 0 0 28px rgba(61,220,132,.15); }

.verify-card { display:grid; gap:8px; align-content:start; }
.verify-card h3 { margin:0; font-size:18px; letter-spacing:-.02em; }
.verify-card .ok { color:var(--good); letter-spacing:.12em; text-transform:uppercase; font-size:11px; margin:0; }
.verify-card dl { margin:8px 0 0; display:grid; grid-template-columns:auto 1fr; gap:6px 12px; font-size:13px; }
.verify-card dt { color:var(--muted); } .verify-card dd { margin:0; }
.verify-card .ghost { opacity:.35; }
.hero-demo[data-phase="success"] .verify-card .ghost { opacity:1; transition:opacity .4s ease; }

.dash-mini { min-height:150px; }
.dash-mini .stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:10px; }
.dash-mini .stat { padding:10px; border-radius:14px; border:1px solid var(--line); background:rgba(0,0,0,.25); }
.dash-mini .stat span { display:block; color:var(--muted); font-size:10px; letter-spacing:.1em; text-transform:uppercase; }
.dash-mini .stat strong { display:block; margin-top:4px; font-size:22px; letter-spacing:-.03em; }
.activity { list-style:none; margin:0; padding:0; display:grid; gap:6px; font-size:12px; color:var(--muted); }
.activity li { display:flex; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:12px; border:1px solid transparent; background:rgba(255,255,255,.02); }
.activity li.flash { border-color:rgba(61,220,132,.45); background:rgba(61,220,132,.08); color:#fff; }

.section { padding:84px 5vw; border-top:1px solid var(--line); }
.section h2 { margin:0 0 10px; font-size:clamp(28px, 3.4vw, 42px); letter-spacing:-.035em; font-weight:560; max-width:18ch; }
.section .one { margin:0 0 28px; color:var(--muted); max-width:46ch; font-size:16px; }
.eyebrow { margin:0 0 10px; color:var(--red); letter-spacing:.16em; text-transform:uppercase; font-size:11px; }

.industry-tabs { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 18px; }
.industry-tabs button {
  border:1px solid var(--line); background:rgba(255,255,255,.03); color:var(--muted);
  border-radius:999px; padding:9px 14px; cursor:pointer;
}
.industry-tabs button.on { color:#fff; border-color:rgba(255,42,58,.55); background:rgba(255,42,58,.14); }
.app-preview { display:grid; grid-template-columns:220px minmax(0,1fr); gap:0; min-height:420px; border:1px solid var(--line); border-radius:24px; overflow:hidden; background:rgba(255,255,255,.02); }
.app-side { padding:18px 14px; border-right:1px solid var(--line); background:rgba(0,0,0,.28); }
.app-side .mark { font-size:12px; letter-spacing:.14em; margin:0 0 16px; }
.app-side .mark em { color:var(--red); font-style:normal; }
.app-side nav { display:grid; gap:4px; }
.app-side a { color:var(--muted); padding:9px 10px; border-radius:10px; font-size:13px; }
.app-side a.on { color:#fff; background:rgba(255,42,58,.16); }
.app-main { padding:18px; display:grid; gap:14px; }
.app-main .head { display:flex; justify-content:space-between; gap:12px; align-items:end; }
.app-main h3 { margin:0; font-size:22px; letter-spacing:-.03em; }
.app-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }
.app-stats article { padding:12px; border-radius:16px; border:1px solid var(--line); background:rgba(0,0,0,.22); }
.app-stats span { display:block; color:var(--muted); font-size:11px; letter-spacing:.08em; text-transform:uppercase; }
.app-stats strong { display:block; margin-top:6px; font-size:24px; letter-spacing:-.03em; }
.people { display:grid; gap:8px; }
.people article { display:grid; grid-template-columns:1fr auto auto; gap:12px; align-items:center; padding:12px 14px; border-radius:14px; border:1px solid var(--line); background:rgba(255,255,255,.02); }
.people strong { display:block; font-size:14px; } .people span { color:var(--muted); font-size:12px; }
.pill { display:inline-flex; padding:4px 9px; border-radius:999px; border:1px solid var(--line); font-size:11px; color:var(--muted); }
.pill.in { color:var(--good); border-color:rgba(61,220,132,.35); background:rgba(61,220,132,.08); }
.pill.late { color:#f0b429; border-color:rgba(240,180,41,.35); background:rgba(240,180,41,.08); }
.pill.out { color:#7eb8ff; border-color:rgba(126,184,255,.35); background:rgba(126,184,255,.08); }

.tech-grid { display:grid; grid-template-columns:1.1fr .9fr; gap:22px; align-items:center; }
.tech-stage { position:relative; min-height:360px; border-radius:24px; border:1px solid rgba(255,42,58,.4); background:radial-gradient(circle at 50% 40%, rgba(255,42,58,.18), #0d0d10 60%); overflow:hidden; }
.tech-stage .face-svg { inset:12% 22%; width:56%; height:76%; }
.tech-labels { list-style:none; margin:0; padding:0; display:grid; gap:10px; }
.tech-labels li { display:flex; gap:10px; align-items:center; padding:12px 14px; border-radius:14px; border:1px solid var(--line); background:rgba(255,255,255,.03); color:var(--muted); }
.tech-labels li.on { color:#fff; border-color:rgba(255,42,58,.45); background:rgba(255,42,58,.1); }
.tech-labels .mark-dot { width:10px; height:10px; border-radius:50%; border:2px solid #5c5854; flex:0 0 auto; }
.tech-labels li.on .mark-dot { border-color:var(--red); background:var(--red); box-shadow:0 0 10px var(--red); }
.tech-labels li.done .mark-dot { border-color:var(--good); background:var(--good); box-shadow:0 0 10px var(--good); }

.reg-steps { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-bottom:16px; }
.reg-steps button { border:1px solid var(--line); background:rgba(255,255,255,.03); color:var(--muted); border-radius:14px; padding:12px 10px; text-align:left; cursor:pointer; }
.reg-steps button.on { color:#fff; border-color:rgba(255,42,58,.5); background:rgba(255,42,58,.12); }
.reg-steps strong { display:block; font-size:12px; letter-spacing:.1em; text-transform:uppercase; margin-bottom:4px; color:var(--red); }
.reg-frame { min-height:280px; border-radius:22px; border:1px solid var(--line); background:rgba(0,0,0,.28); padding:20px; position:relative; overflow:hidden; }
.reg-pane { display:none; animation:fadeIn .35s ease; }
.reg-pane.on { display:block; }
.reg-pane h3 { margin:0 0 12px; font-size:20px; }
.fake-form { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.fake-form label { display:grid; gap:4px; font-size:12px; color:var(--muted); }
.fake-form span { display:block; padding:11px 12px; border-radius:12px; border:1px solid var(--line); background:rgba(255,255,255,.03); color:#fff; font-size:14px; }
.profile-card { display:flex; gap:16px; align-items:center; padding:16px; border-radius:18px; border:1px solid rgba(61,220,132,.35); background:rgba(61,220,132,.08); }
.avatar { width:64px; height:64px; border-radius:16px; background:rgba(255,42,58,.18); border:1px solid rgba(255,42,58,.4); display:grid; place-items:center; font-weight:650; }

.dash-live { display:grid; grid-template-columns:1.2fr .8fr; gap:16px; }
.bars { display:flex; align-items:end; gap:8px; height:120px; margin-top:12px; }
.bars i { flex:1; display:block; background:linear-gradient(180deg,#ff3144,#9f1224); border-radius:8px 8px 0 0; min-height:8px; transition:height .5s ease; }

.report-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.report-card { border:1px solid var(--line); border-radius:20px; padding:18px; background:rgba(255,255,255,.03); }
.report-card table { width:100%; border-collapse:collapse; font-size:13px; margin-top:10px; }
.report-card th, .report-card td { text-align:left; padding:8px 6px; border-bottom:1px solid var(--line); color:var(--muted); }
.report-card td:last-child, .report-card th:last-child { text-align:right; color:#fff; }

.experiences { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
.experiences article { border:1px solid var(--line); border-radius:20px; padding:20px; background:rgba(255,255,255,.03); }
.experiences h3 { margin:0 0 8px; font-size:18px; }
.experiences ul { margin:12px 0 0; padding-left:1.1em; color:var(--muted); font-size:14px; display:grid; gap:6px; }

.flow { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:8px; }
.flow article { padding:16px 12px; border:1px solid var(--line); border-radius:16px; background:rgba(255,255,255,.03); text-align:center; position:relative; }
.flow span { display:block; color:var(--red); font-size:11px; letter-spacing:.14em; margin-bottom:8px; }
.flow strong { display:block; font-size:14px; letter-spacing:-.02em; }
.flow article:not(:last-child):after { content:""; position:absolute; right:-7px; top:50%; width:10px; height:1px; background:rgba(255,42,58,.55); }

.security { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }
.security article { padding:18px; border-radius:18px; border:1px solid var(--line); background:rgba(255,255,255,.03); }
.security h3 { margin:0 0 6px; font-size:16px; } .security p { margin:0; color:var(--muted); font-size:14px; }

.price { display:grid; grid-template-columns:1.15fr .85fr; gap:18px; }
.price article { border:1px solid var(--line); border-radius:24px; padding:24px; background:rgba(255,255,255,.03); }
.price article.featured { border-color:rgba(255,42,58,.5); box-shadow:0 0 48px rgba(255,42,58,.12); }
.price .tag { display:inline-block; margin:0 0 12px; color:#d7ffea; border:1px solid rgba(61,220,132,.4); border-radius:999px; padding:4px 10px; font-size:11px; letter-spacing:.14em; text-transform:uppercase; }
.price .kicker { margin:0; color:var(--red); letter-spacing:.16em; text-transform:uppercase; font-size:12px; }
.price strong { display:block; margin:10px 0 6px; font-size:clamp(34px, 4.5vw, 48px); letter-spacing:-.05em; font-variant-numeric:tabular-nums; }
.price .dual { color:var(--muted); margin:0 0 14px; }
.price .spec { list-style:none; margin:0; padding:0; display:grid; gap:8px; color:var(--muted); font-size:14px; }
.price .spec li { display:flex; gap:10px; }
.price .spec li::before { content:""; width:6px; height:6px; margin-top:8px; border-radius:50%; background:var(--red); box-shadow:0 0 10px var(--red); flex:0 0 auto; }

.close { padding:88px 5vw 96px; border-top:1px solid var(--line); display:grid; grid-template-columns:1.2fr .8fr; gap:24px; align-items:center; position:relative; overflow:hidden; }
.close h2 { margin:0 0 10px; font-size:clamp(32px, 5vw, 52px); letter-spacing:-.04em; font-weight:560; max-width:14ch; }
.close p { margin:0 0 22px; color:var(--muted); max-width:40ch; }
.foot { color:var(--muted); font-size:13px; padding:0 5vw 28px; }

@keyframes scanY { from { top:18%; } to { top:78%; } }
@keyframes pulse { 0%,100% { opacity:.55; } 50% { opacity:1; } }
@keyframes fadeIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }

@media (max-width:980px) {
  .hero, .stage-row, .tech-grid, .dash-live, .report-grid, .close, .price { grid-template-columns:1fr; }
  .app-preview { grid-template-columns:1fr; }
  .app-side { border-right:0; border-bottom:1px solid var(--line); }
  .app-side nav { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .app-stats, .reg-steps, .experiences, .security, .flow { grid-template-columns:1fr 1fr; }
  .flow article:not(:last-child):after { display:none; }
}
@media (max-width:720px) {
  body { padding-bottom:calc(78px + env(safe-area-inset-bottom, 0px)); }
  .mobile-cta { display:grid; grid-template-columns:.85fr 1.15fr; gap:8px; position:fixed; left:0; right:0; bottom:0; z-index:20; padding:10px 12px calc(10px + env(safe-area-inset-bottom, 0px)); background:rgba(7,7,9,.93); border-top:1px solid var(--line); backdrop-filter:blur(18px); }
  .mobile-cta .btn { min-height:52px; border-radius:16px; font-size:15px; }
  .top, .demo-note, .hero, .section, .close, .foot { padding-left:16px; padding-right:16px; }
  .top { gap:8px; padding-top:calc(12px + env(safe-area-inset-top, 0px)); }
  .brand img { height:32px; }
  .nav { gap:6px; flex-shrink:0; }
  .nav .btn { padding:10px 12px; border-radius:12px; font-size:14px; white-space:nowrap; }
  .nav .btn.nav-explore { display:none; }
  .nav .btn.nav-login { display:inline-flex; }
  .hero { padding-top:96px; }
  .actions .btn, .close .btn { width:100%; }
  .app-stats, .reg-steps, .experiences, .security, .flow, .fake-form { grid-template-columns:1fr; }
  .people article { grid-template-columns:1fr; justify-items:start; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior:auto; }
  .scan-beam, .dot, .face-svg { animation:none !important; }
}
`;

export function landingPage() {
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#070709"><meta name="description" content="Clok It — identity-powered attendance with Face Clock, NFC, QR and PIN. Simulated product demo on this page.">
<meta name="apple-mobile-web-app-capable" content="yes"><link rel="manifest" href="/manifest.webmanifest">
<title>${BRAND.product} · Attendance, verified</title>
<style>${style}</style>
</head><body>
<header class="top" id="top">
  <a class="brand" href="/"><img src="${BRAND.logoLargeUrl}" height="40" alt="${BRAND.product}"></a>
  <nav class="nav">
    <a class="btn quiet nav-explore" href="#demo">Explore</a>
    <a class="btn quiet nav-login" href="/login">Login</a>
    <a class="btn" href="/signup">Get Started</a>
  </nav>
</header>
<p class="demo-note"><strong>Simulated demo.</strong> Animations use sample employees and fake attendance events. No live biometrics and no production records are created on this page.</p>

<section class="hero" id="top-hero">
  <div class="hero-copy">
    <p class="hero-mark">CLOK <em>IT</em></p>
    <h1>Attendance, Verified.</h1>
    <p class="lead">Smart facial recognition attendance management. Know who is at work, when they arrive and when they leave — from one intelligent platform.</p>
    <div class="actions">
      <a class="btn" href="/signup">Get Started</a>
      <a class="btn quiet" href="#tech">Explore the Technology</a>
    </div>
  </div>
  <div class="hero-stage hero-demo" id="hero-demo" data-phase="idle" aria-label="Simulated Face Clock demonstration">
    <div class="stage-row">
      <div class="panel terminal-live">
        <div class="panel-head"><span><span class="live-dot"></span>Attendance terminal</span><span id="hero-phase-label">Waiting</span></div>
        <div class="scan-stage">
          <svg class="face-svg" viewBox="0 0 200 240" aria-hidden="true">
            <ellipse class="outline" cx="100" cy="108" rx="48" ry="64"/>
            <path class="mesh" d="M60 102 Q78 92 92 102"/>
            <path class="mesh" d="M108 102 Q122 92 140 102"/>
            <path class="mesh" d="M100 110 V142"/>
            <path class="mesh" d="M82 158 Q100 172 118 158"/>
            <path class="guide" d="M68 74 Q100 52 132 74"/>
            <circle class="dot" cx="78" cy="106" r="3"/>
            <circle class="dot" cx="122" cy="106" r="3"/>
            <circle class="dot" cx="100" cy="148" r="2.5"/>
            <circle class="dot" cx="88" cy="128" r="2"/>
            <circle class="dot" cx="112" cy="128" r="2"/>
          </svg>
          <span class="scan-beam"></span>
          <p class="scan-label" id="hero-scan-label">Camera ready</p>
        </div>
      </div>
      <div class="panel verify-card">
        <p class="ok" id="hero-ok">Demonstration</p>
        <h3 id="hero-title">Waiting for face</h3>
        <dl class="ghost" id="hero-meta">
          <dt>Employee</dt><dd>Sarah Williams</dd>
          <dt>ID</dt><dd>CLK-0024</dd>
          <dt>Status</dt><dd>Clocked In</dd>
          <dt>Time</dt><dd id="hero-time">08:02</dd>
        </dl>
      </div>
    </div>
    <div class="panel dash-mini">
      <div class="panel-head"><span>Admin dashboard</span><span>Live sample</span></div>
      <div class="stats">
        <div class="stat"><span>Present</span><strong id="hero-present">24</strong></div>
        <div class="stat"><span>Late</span><strong id="hero-late">3</strong></div>
        <div class="stat"><span>Rate</span><strong id="hero-rate">86%</strong></div>
      </div>
      <ul class="activity" id="hero-activity">
        <li><span>Thabo N. · Face</span><span>07:58</span></li>
        <li><span>Aisha K. · NFC</span><span>07:59</span></li>
        <li><span>Jordan P. · QR</span><span>08:00</span></li>
      </ul>
    </div>
  </div>
</section>

<section class="section" id="demo">
  <p class="eyebrow">Interactive preview</p>
  <h2>One platform. Your workforce. Complete visibility.</h2>
  <p class="one">Switch industries to see how Clok It looks with realistic sample teams. This preview mirrors the product language — simulated data only.</p>
  <div class="industry-tabs" id="industry-tabs" role="tablist" aria-label="Industry preview"></div>
  <div class="app-preview" id="app-preview">
    <aside class="app-side">
      <p class="mark">CLOK <em>IT</em></p>
      <nav>
        <a class="on" href="#demo">Overview</a>
        <a href="#demo">Attendance</a>
        <a href="#demo">Employees</a>
        <a href="#demo">Face Clock</a>
        <a href="#demo">Reports</a>
        <a href="#demo">Settings</a>
      </nav>
    </aside>
    <div class="app-main">
      <div class="head">
        <div>
          <p class="eyebrow" id="preview-industry">Restaurant</p>
          <h3 id="preview-title">Kitchen &amp; floor attendance</h3>
        </div>
        <span class="pill" id="preview-shift">Lunch service</span>
      </div>
      <div class="app-stats" id="preview-stats"></div>
      <div class="people" id="preview-people"></div>
    </div>
  </div>
</section>

<section class="section" id="tech">
  <p class="eyebrow">Face Clock</p>
  <h2>Your face is your clock.</h2>
  <p class="one">Watch a simulated Face Clock cycle: detect, map landmarks, verify, then write an attendance event. Red guides, green on success — the same language as the live product.</p>
  <div class="tech-grid">
    <div class="tech-stage hero-demo" id="tech-demo" data-phase="idle">
      <svg class="face-svg" viewBox="0 0 200 240" aria-hidden="true">
        <ellipse class="outline" cx="100" cy="108" rx="48" ry="64"/>
        <path class="mesh" d="M60 102 Q78 92 92 102"/><path class="mesh" d="M108 102 Q122 92 140 102"/>
        <path class="mesh" d="M100 110 V142"/><path class="mesh" d="M82 158 Q100 172 118 158"/>
        <path class="guide" d="M68 74 Q100 52 132 74"/>
        <circle class="dot" cx="78" cy="106" r="3"/><circle class="dot" cx="122" cy="106" r="3"/>
        <circle class="dot" cx="100" cy="148" r="2.5"/><circle class="dot" cx="70" cy="120" r="2"/><circle class="dot" cx="130" cy="120" r="2"/>
      </svg>
      <span class="scan-beam"></span>
      <p class="scan-label" id="tech-scan-label">Face detected</p>
    </div>
    <ol class="tech-labels" id="tech-labels">
      <li data-step="detect"><span class="mark-dot"></span>Face detected</li>
      <li data-step="map"><span class="mark-dot"></span>Facial landmarks mapped</li>
      <li data-step="verify"><span class="mark-dot"></span>Identity verification</li>
      <li data-step="match"><span class="mark-dot"></span>Employee matched</li>
      <li data-step="record"><span class="mark-dot"></span>Attendance recorded</li>
    </ol>
  </div>
</section>

<section class="section" id="register">
  <p class="eyebrow">Employee registration</p>
  <h2>Get your workforce ready in minutes.</h2>
  <p class="one">A simulated enrollment walkthrough: details, live face registration, profile, activation. Consent stays first-class in the real product.</p>
  <div class="reg-steps" id="reg-steps">
    <button type="button" class="on" data-reg="1"><strong>01</strong>Employee details</button>
    <button type="button" data-reg="2"><strong>02</strong>Facial registration</button>
    <button type="button" data-reg="3"><strong>03</strong>Profile creation</button>
    <button type="button" data-reg="4"><strong>04</strong>Activation</button>
  </div>
  <div class="reg-frame">
    <div class="reg-pane on" data-reg-pane="1">
      <h3>Register new employee</h3>
      <div class="fake-form">
        <label>Full name<span>Sarah Williams</span></label>
        <label>Employee number<span>CLK-0024</span></label>
        <label>Department<span>Front of house</span></label>
        <label>Position<span>Waiter</span></label>
        <label>Email<span>sarah@demo.clokit</span></label>
        <label>Phone<span>+27 82 000 0024</span></label>
      </div>
    </div>
    <div class="reg-pane" data-reg-pane="2">
      <h3>Facial recognition setup</h3>
      <p class="one" style="margin-bottom:12px">Front · Left · Right · Up · Down. Live camera enrollment in the real app — simulated here.</p>
      <div class="scan-stage" style="max-width:420px">
        <svg class="face-svg" viewBox="0 0 200 240" aria-hidden="true">
          <ellipse class="outline" cx="100" cy="108" rx="48" ry="64"/>
          <path class="mesh" d="M60 102 Q78 92 92 102"/><path class="mesh" d="M108 102 Q122 92 140 102"/>
          <path class="guide" d="M68 74 Q100 52 132 74"/>
          <circle class="dot" cx="78" cy="106" r="3"/><circle class="dot" cx="122" cy="106" r="3"/>
        </svg>
        <span class="scan-beam" style="opacity:1;animation:scanY 1.8s ease-in-out infinite alternate"></span>
        <p class="scan-label">Capturing angles 3 / 5</p>
      </div>
    </div>
    <div class="reg-pane" data-reg-pane="3">
      <h3>Employee profile</h3>
      <div class="profile-card">
        <div class="avatar" aria-hidden="true">SW</div>
        <div>
          <strong>Sarah Williams</strong>
          <p class="one" style="margin:4px 0 0">CLK-0024 · Front of house · Waiter</p>
          <p class="pill in" style="margin-top:8px">Face ready</p>
        </div>
      </div>
    </div>
    <div class="reg-pane" data-reg-pane="4">
      <h3>Employee successfully registered</h3>
      <p class="one">Sarah is available on Face Clock stations. NFC, QR and PIN remain as backups when camera enrollment is not used.</p>
      <p class="pill in" style="margin-top:12px">Active in Clok It</p>
    </div>
  </div>
</section>

<section class="section" id="dashboard">
  <p class="eyebrow">Administrator view</p>
  <h2>A living command centre.</h2>
  <p class="one">When someone clocks in, present counts, activity and weekly bars update. This is a simulated dashboard — the real /app overview uses your tenant data.</p>
  <div class="dash-live">
    <div class="panel">
      <div class="panel-head"><span>Today</span><button class="btn quiet" type="button" id="sim-clock" style="padding:8px 12px">Simulate clock-in</button></div>
      <div class="app-stats" id="live-stats">
        <article><span>Employees</span><strong id="live-total">42</strong></article>
        <article><span>Present</span><strong id="live-present">24</strong></article>
        <article><span>Absent</span><strong id="live-absent">15</strong></article>
        <article><span>Late</span><strong id="live-late">3</strong></article>
      </div>
      <div class="bars" id="live-bars" aria-hidden="true"></div>
    </div>
    <div class="panel">
      <div class="panel-head"><span>Recent activity</span><span>Sample</span></div>
      <ul class="activity" id="live-activity"></ul>
    </div>
  </div>
</section>

<section class="section" id="reports">
  <p class="eyebrow">Reporting</p>
  <h2>Every clock-in tells a story.</h2>
  <p class="one">Daily boards become weekly trends and exportable management reports. Sample figures only.</p>
  <div class="report-grid">
    <article class="report-card">
      <p class="eyebrow">Daily attendance</p>
      <h3 style="margin:0;font-size:18px">Wednesday · sample site</h3>
      <table>
        <thead><tr><th>Person</th><th>First in</th><th>Method</th></tr></thead>
        <tbody>
          <tr><td>Sarah Williams</td><td>08:02</td><td>Face</td></tr>
          <tr><td>Thabo Ndlovu</td><td>07:58</td><td>Face</td></tr>
          <tr><td>Aisha Khan</td><td>07:59</td><td>NFC</td></tr>
          <tr><td>Jordan Patel</td><td>08:11</td><td>QR</td></tr>
        </tbody>
      </table>
    </article>
    <article class="report-card">
      <p class="eyebrow">Weekly summary</p>
      <h3 style="margin:0;font-size:18px">Hours &amp; late marks</h3>
      <table>
        <thead><tr><th>Metric</th><th>Value</th></tr></thead>
        <tbody>
          <tr><td>Attendance rate</td><td>86%</td></tr>
          <tr><td>Late arrivals</td><td>11</td></tr>
          <tr><td>Estimated hours</td><td>1 284</td></tr>
          <tr><td>Export</td><td>HTML / PDF</td></tr>
        </tbody>
      </table>
    </article>
  </div>
</section>

<section class="section" id="experiences">
  <p class="eyebrow">Connected experiences</p>
  <h2>Admin, employee, terminal.</h2>
  <p class="one">One identity engine across three surfaces.</p>
  <div class="experiences">
    <article>
      <h3>Administrator</h3>
      <p class="one" style="margin:0">Workforce command centre.</p>
      <ul>
        <li>Overview &amp; attendance boards</li>
        <li>Face enrollment with consent</li>
        <li>Departments, shifts, reports</li>
        <li>Role-based permissions</li>
      </ul>
    </article>
    <article>
      <h3>Employee</h3>
      <p class="one" style="margin:0">Proof of presence, simply.</p>
      <ul>
        <li>Clock in / out</li>
        <li>Verification confirmation</li>
        <li>Personal history</li>
        <li>Assigned site context</li>
      </ul>
    </article>
    <article>
      <h3>Attendance terminal</h3>
      <p class="one" style="margin:0">Floor-ready Face Clock.</p>
      <ul>
        <li>Camera activation</li>
        <li>Landmark guidance</li>
        <li>Green success state</li>
        <li>NFC / QR / PIN backups</li>
      </ul>
    </article>
  </div>
</section>

<section class="section" id="how">
  <p class="eyebrow">How it works</p>
  <h2>From arrival to report.</h2>
  <p class="one">The same identity record moves through every stage.</p>
  <div class="flow">
    <article><span>01</span><strong>Employee arrives</strong></article>
    <article><span>02</span><strong>Facial recognition</strong></article>
    <article><span>03</span><strong>Identity verified</strong></article>
    <article><span>04</span><strong>Attendance recorded</strong></article>
    <article><span>05</span><strong>Dashboard updates</strong></article>
    <article><span>06</span><strong>Reports available</strong></article>
  </div>
</section>

<section class="section" id="security">
  <p class="eyebrow">Trust</p>
  <h2>Built for accountable workplaces.</h2>
  <p class="one">Hybrid verification, tenant isolation, and append-only history. No unsupported accuracy or certification claims.</p>
  <div class="security">
    <article><h3>Controlled access</h3><p>Administrators manage people, stations and permissions inside their company only.</p></article>
    <article><h3>Identity verification</h3><p>Face is high-assurance after consent. NFC, QR and PIN stay first-class backups.</p></article>
    <article><h3>Auditability</h3><p>Attendance and evidence are append-only. Corrections become new events, not silent edits.</p></article>
    <article><h3>Tenant isolation</h3><p>No cross-company biometric search or shared face gallery.</p></article>
    <article><h3>POPIA-aware</h3><p>Biometric templates are sensitive even without storing photographs. Consent first.</p></article>
    <article><h3>Central records</h3><p>One identity across Workforce attendance, Access, and Verify handovers.</p></article>
  </div>
</section>

<section class="section" id="pricing">
  <p class="eyebrow">Commercial</p>
  <h2>Setup unlocks it.</h2>
  <p class="one">Pay once for up to ${PRICING.includedSeats} employees. Monthly maintenance is compulsory.</p>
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

<section class="close" id="start">
  <div>
    <h2>Know who's working. Know when they arrived.</h2>
    <p>Bring workforce attendance into one intelligent system — Face Clock first, hybrid backups always available.</p>
    <div class="actions">
      <a class="btn" href="/signup">Create Your Account</a>
      <a class="btn quiet" href="mailto:${BRAND.supportEmail}?subject=Clok%20It%20demonstration">Book a Demonstration</a>
    </div>
  </div>
  <div class="panel dash-mini" aria-hidden="true">
    <div class="panel-head"><span>Sample overview</span><span>Clok It</span></div>
    <div class="stats">
      <div class="stat"><span>Present</span><strong>28</strong></div>
      <div class="stat"><span>Late</span><strong>2</strong></div>
      <div class="stat"><span>Rate</span><strong>91%</strong></div>
    </div>
  </div>
</section>
<p class="foot">© ${BRAND.company}. Licensed software. <a href="/privacy">Privacy &amp; capacity</a></p>
<nav class="mobile-cta" aria-label="Get started">
  <a class="btn quiet" href="/login">Login</a>
  <a class="btn" href="/signup">Get Started</a>
</nav>

<script type="module">
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const industries = {
  restaurant: {
    label: "Restaurant",
    title: "Kitchen & floor attendance",
    shift: "Lunch service",
    stats: [["Present", "18"], ["Late", "2"], ["On shift", "22"], ["Rate", "89%"]],
    people: [
      ["Sarah Williams", "Waiter", "in", "08:02"],
      ["Thabo Ndlovu", "Chef", "in", "07:41"],
      ["Aisha Khan", "Host", "late", "08:19"],
      ["Jordan Patel", "Manager", "in", "07:55"],
    ],
  },
  retail: {
    label: "Retail",
    title: "Branch floor attendance",
    shift: "Opening shift",
    stats: [["Present", "14"], ["Late", "1"], ["Cashiers", "6"], ["Rate", "92%"]],
    people: [
      ["Lindiwe Moyo", "Cashier", "in", "08:00"],
      ["Chris Adams", "Supervisor", "in", "07:50"],
      ["Nomsa Dlamini", "Assistant", "out", "13:02"],
      ["Peter Botha", "Stock", "in", "08:05"],
    ],
  },
  office: {
    label: "Office",
    title: "Headquarters working hours",
    shift: "Standard day",
    stats: [["Present", "31"], ["Late", "4"], ["Remote note", "3"], ["Rate", "84%"]],
    people: [
      ["Amelia Roux", "Ops", "in", "08:12"],
      ["Kabelo Molefe", "Finance", "late", "08:41"],
      ["Priya Naidoo", "HR", "in", "07:58"],
      ["Sam Meyer", "Admin", "in", "08:03"],
    ],
  },
  security: {
    label: "Security",
    title: "Site rotation board",
    shift: "Day patrol",
    stats: [["On post", "12"], ["Late", "0"], ["Sites", "4"], ["Rate", "97%"]],
    people: [
      ["Marcus Pillay", "Officer", "in", "05:58"],
      ["Fatima Jacobs", "Supervisor", "in", "05:55"],
      ["Leo van Wyk", "Officer", "in", "06:01"],
      ["Zanele Sithole", "Control", "in", "05:50"],
    ],
  },
  construction: {
    label: "Construction",
    title: "Site daily muster",
    shift: "Site A",
    stats: [["On site", "46"], ["Late", "5"], ["Supervisors", "3"], ["Rate", "88%"]],
    people: [
      ["Diego Costa", "Foreman", "in", "06:30"],
      ["Sipho Khumalo", "Artisan", "in", "06:42"],
      ["Ravi Chetty", "Safety", "late", "07:10"],
      ["Helen Brooks", "QS", "in", "07:00"],
    ],
  },
  healthcare: {
    label: "Healthcare",
    title: "Ward shift attendance",
    shift: "Day ward",
    stats: [["On duty", "27"], ["Late", "1"], ["Nurses", "16"], ["Rate", "94%"]],
    people: [
      ["Nurse Ada Mensah", "Ward 2", "in", "06:45"],
      ["Dr. Ian Blake", "Clinic", "in", "07:15"],
      ["Reception Lee", "Front desk", "in", "07:00"],
      ["Porter Naledi", "Support", "late", "07:22"],
    ],
  },
};

const tabs = document.querySelector("#industry-tabs");
const statsEl = document.querySelector("#preview-stats");
const peopleEl = document.querySelector("#preview-people");
Object.entries(industries).forEach(([key, pack], index) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = pack.label;
  btn.dataset.industry = key;
  if (index === 0) btn.classList.add("on");
  btn.addEventListener("click", () => selectIndustry(key));
  tabs.appendChild(btn);
});

function selectIndustry(key) {
  const pack = industries[key];
  if (!pack) return;
  tabs.querySelectorAll("button").forEach((btn) => btn.classList.toggle("on", btn.dataset.industry === key));
  document.querySelector("#preview-industry").textContent = pack.label;
  document.querySelector("#preview-title").textContent = pack.title;
  document.querySelector("#preview-shift").textContent = pack.shift;
  statsEl.innerHTML = pack.stats.map(([label, value]) => \`<article><span>\${label}</span><strong>\${value}</strong></article>\`).join("");
  peopleEl.innerHTML = pack.people.map(([name, role, state, time]) => \`
    <article>
      <div><strong>\${name}</strong><span>\${role}</span></div>
      <span class="pill \${state}">\${state === "in" ? "Clocked in" : state === "late" ? "Late" : "Clocked out"}</span>
      <span>\${time}</span>
    </article>\`).join("");
}
selectIndustry("restaurant");

const top = document.querySelector("#top");
window.addEventListener("scroll", () => top.classList.toggle("scrolled", window.scrollY > 12), { passive: true });

const hero = document.querySelector("#hero-demo");
const tech = document.querySelector("#tech-demo");
const techLabels = [...document.querySelectorAll("#tech-labels li")];
const phases = [
  { id: "detect", label: "Detecting", scan: "Position face", title: "Scanning…", ok: "Detecting" },
  { id: "map", label: "Mapping", scan: "Landmarks mapped", title: "Mapping face…", ok: "Mapping" },
  { id: "verify", label: "Verifying", scan: "Verifying identity", title: "Matching employee…", ok: "Verifying" },
  { id: "success", label: "Verified", scan: "Employee verified", title: "EMPLOYEE VERIFIED", ok: "Success" },
];

function setHeroPhase(phase, index) {
  hero.dataset.phase = phase.id;
  document.querySelector("#hero-phase-label").textContent = phase.label;
  document.querySelector("#hero-scan-label").textContent = phase.scan;
  document.querySelector("#hero-title").textContent = phase.title;
  document.querySelector("#hero-ok").textContent = phase.ok;
  document.querySelector("#hero-meta").classList.toggle("ghost", phase.id !== "success");
  if (phase.id === "success") {
    const now = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit" }).format(new Date());
    document.querySelector("#hero-time").textContent = now;
    const present = document.querySelector("#hero-present");
    present.textContent = String(Number(present.textContent) + 1);
    const list = document.querySelector("#hero-activity");
    const row = document.createElement("li");
    row.className = "flash";
    row.innerHTML = \`<span>Sarah W. · Face</span><span>\${now}</span>\`;
    list.prepend(row);
    while (list.children.length > 4) list.lastElementChild.remove();
    setTimeout(() => row.classList.remove("flash"), 1200);
  }
  tech.dataset.phase = phase.id === "success" ? "success" : phase.id;
  document.querySelector("#tech-scan-label").textContent = phase.scan;
  const stepMap = ["detect", "map", "verify", "match", "record"];
  techLabels.forEach((li, i) => {
    const activeIndex = phase.id === "detect" ? 0 : phase.id === "map" ? 1 : phase.id === "verify" ? 2 : 4;
    li.classList.toggle("on", i === activeIndex);
    li.classList.toggle("done", i < activeIndex || phase.id === "success");
  });
}

let phaseIndex = 0;
function tickHero() {
  if (document.hidden) return;
  setHeroPhase(phases[phaseIndex % phases.length], phaseIndex);
  phaseIndex += 1;
}
if (reduce) {
  setHeroPhase(phases[3], 3);
} else {
  tickHero();
  setInterval(tickHero, 2200);
}

const regButtons = [...document.querySelectorAll("#reg-steps button")];
const regPanes = [...document.querySelectorAll("[data-reg-pane]")];
function showReg(step) {
  regButtons.forEach((btn) => btn.classList.toggle("on", btn.dataset.reg === String(step)));
  regPanes.forEach((pane) => pane.classList.toggle("on", pane.dataset.regPane === String(step)));
}
regButtons.forEach((btn) => btn.addEventListener("click", () => showReg(btn.dataset.reg)));
if (!reduce) {
  let regStep = 1;
  setInterval(() => {
    if (document.hidden) return;
    regStep = (regStep % 4) + 1;
    showReg(regStep);
  }, 4000);
}

const liveActivity = document.querySelector("#live-activity");
const seedActivity = [
  ["Thabo N. · Face", "07:58"],
  ["Aisha K. · NFC", "07:59"],
  ["Jordan P. · QR", "08:00"],
  ["Lindiwe M. · Face", "08:01"],
];
function renderLiveActivity(rows) {
  liveActivity.innerHTML = rows.map(([a, b]) => \`<li><span>\${a}</span><span>\${b}</span></li>\`).join("");
}
renderLiveActivity(seedActivity);
const bars = document.querySelector("#live-bars");
const barHeights = [42, 58, 61, 55, 70, 66, 48];
bars.innerHTML = barHeights.map((h) => \`<i style="height:\${h}%"></i>\`).join("");

document.querySelector("#sim-clock").addEventListener("click", () => {
  const present = document.querySelector("#live-present");
  const absent = document.querySelector("#live-absent");
  present.textContent = String(Number(present.textContent) + 1);
  absent.textContent = String(Math.max(0, Number(absent.textContent) - 1));
  const now = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit" }).format(new Date());
  seedActivity.unshift(["Demo clock-in · Face", now]);
  if (seedActivity.length > 5) seedActivity.pop();
  renderLiveActivity(seedActivity);
  liveActivity.firstElementChild?.classList.add("flash");
  const next = barHeights.map((h, i) => (i === barHeights.length - 1 ? Math.min(100, h + 8) : h));
  bars.innerHTML = next.map((h) => \`<i style="height:\${h}%"></i>\`).join("");
});
</script>
</body></html>`;
}
