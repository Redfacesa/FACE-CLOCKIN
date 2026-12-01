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
  .brand { display:flex; gap:10px; align-items:center; letter-spacing:.08em; font-size:14px; text-decoration:none; font-weight:650; }
  .brand img { width:34px; height:34px; border-radius:10px; box-shadow:0 0 16px rgba(255,42,58,.45); display:block; }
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

export function landingPage() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${BRAND.product}</title><style>${publicStyle}</style></head><body>
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoUrl}" width="34" height="34" alt="${BRAND.product}"><span>CLOK <em>IT</em><small>${BRAND.poweredBy}</small></span></a><nav><a href="#how">How it works</a><a href="#security">Security</a><a href="#pricing">Pricing</a><a class="btn quiet" href="/login">Business login</a><a class="btn" href="/signup">Register your business</a></nav></header>
    <main>
      <section class="hero">
        <div>
          <p class="status"><span class="pulse"></span> BIOMETRIC STACK · ONLINE</p>
          <h1>Your workforce. Accounted for. In real time.</h1>
          <p class="lead">${BRAND.tagline}. Face match, NFC, QR, stations, hours and payroll-ready records in one configurable identity engine. Built for South Africa and international teams.</p>
          <div class="actions"><a class="btn" href="/signup">Register your business</a><a class="btn quiet" href="#pricing">View pricing</a></div>
          <div class="methods">
            <article class="method"><span>Biometric</span><strong>Face</strong><p>Live match at the station.</p></article>
            <article class="method"><span>Tap</span><strong>NFC</strong><p>A card linked to the same person.</p></article>
            <article class="method"><span>Scan</span><strong>QR</strong><p>A pass that still needs a PIN.</p></article>
          </div>
        </div>
        <div class="device" id="demo">
          <div class="device-bar"><span class="status"><span class="pulse"></span> LIVE DEMO</span><strong id="hero-clock">--:--</strong></div>
          <div class="visor" aria-hidden="true">
            <svg class="mesh" viewBox="0 0 200 240">
              <ellipse cx="100" cy="108" rx="46" ry="62" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.4"/>
              <path d="M62 104 Q78 96 90 104" fill="none" stroke="#fff" stroke-width="1.2"/>
              <path d="M110 104 Q122 96 138 104" fill="none" stroke="#fff" stroke-width="1.2"/>
              <path d="M100 112 V138" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.2"/>
              <path d="M84 156 Q100 168 116 156" fill="none" stroke="#fff" stroke-width="1.2"/>
              <path d="M70 78 Q100 58 130 78" fill="none" stroke="rgba(255,90,90,.9)" stroke-width="1.2"/>
              <circle cx="78" cy="108" r="2" fill="#fff"/><circle cx="122" cy="108" r="2" fill="#fff"/>
            </svg>
            <span class="scan" id="demo-scan"></span>
          </div>
          <div class="demo-copy">
            <p class="demo-kicker" id="demo-kicker">Demonstration</p>
            <h3 id="demo-title">Identity verification</h3>
            <p id="demo-body">A preview of the employee clocking experience. This is not a live attendance record.</p>
            <span class="chip" id="demo-chip">Face recognition</span>
          </div>
          <div class="demo-nav" id="demo-nav"></div>
        </div>
      </section>
      <section class="section" id="how">
        <p class="kicker">How the technology works</p>
        <h2>Four steps. One attendance record.</h2>
        <p class="lead">Tap a step. The panel is a demonstration of the product, not a clocking of a real employee.</p>
        <div class="stage" id="stage">
          <p class="demo-kicker" id="stage-kicker">01 Biometric registration</p>
          <h3 id="stage-title">360 facial capture</h3>
          <p id="stage-body">The owner registers a face with consent. The camera stays visible. Landmarks follow the jaw, eyes, nose and mouth. Five angles build the template.</p>
          <div class="scan" id="stage-scan"></div>
        </div>
        <div class="stage-nav" id="stage-nav"></div>
      </section>
      <section class="section" id="security">
        <p class="kicker">Access control</p>
        <h2>A code identifies. It does not clock anyone in.</h2>
        <div class="grid">
          <article class="card"><h3>Face</h3><p>The live face is compared with that company’s templates. A failed match does not keep the previous person’s name.</p></article>
          <article class="card"><h3>NFC</h3><p>The card stores a random link, not a name or ID number. A lost card can be deactivated.</p></article>
          <article class="card"><h3>QR pass</h3><p>Each employee can hold a personal QR. It is a random, revocable token. The station still asks for that employee’s PIN before it records attendance.</p></article>
          <article class="card"><h3>One record</h3><p>Face, card and QR all write the same clock-in or clock-out. Hours, lateness and overtime are read from that record.</p></article>
        </div>
      </section>
      <section class="section" id="pricing">
        <p class="kicker">Commercial</p>
        <h2>Setup and maintenance. Full stack included.</h2>
        <p class="lead">One setup fee unlocks the business. Monthly maintenance keeps cards, QR, reviews and payroll reports running. Prices in rand and US dollars for national and international teams.</p>
        <div class="price">
          <article class="featured">
            <span class="tag">Required</span>
            <p class="kicker" style="margin:0">Business setup</p>
            <strong class="mono-price">${PRICING.setupZar}</strong>
            <p class="dual">${PRICING.setupUsd} USD · one-time via Paystack</p>
            <p>Paid after email verification. Red Face then verifies ownership and unlocks live clocking.</p>
            <ul class="spec">${packageIncludesHtml(escapeHtml)}</ul>
          </article>
          <article>
            <p class="kicker" style="margin:0">Monthly maintenance</p>
            <strong class="mono-price">${PRICING.subUsd}</strong>
            <p class="dual">${subscriptionProductLabel()}</p>
            <p>Keeps the workspace live: NFC access cards, business cards, Google review kit, QR clock-in, and monthly employee time plus salary reports.</p>
            <ul class="spec">
              <li>Same inclusions every month while the plan is active</li>
              <li>Red Face internal accounts stay complimentary</li>
              <li>Extra NFC cards available at ${PRICING.cardZar} each when you need more</li>
            </ul>
          </article>
        </div>
      </section>
      <section class="section">
        <h2>Deploy the station. Clock the shift.</h2>
        <p class="lead">Register the business, complete setup payment, pass verification, then put people on face, card or QR.</p>
        <p><a class="btn" href="/signup">Register your business</a></p>
      </section>
    </main>
    <p class="foot">© Red Face (Pty) Ltd. Licensed software.</p>
    <script>
      const frames = [
        ["Arrive", "08:02", "An employee stands at the station.", "Face recognition"],
        ["Scanning", "Face aligned", "The frame follows the live face. A stranger is not named.", "Tracking"],
        ["Clocked in", "Recorded", "The match is saved for this company only.", "Clocked in"],
        ["NFC", "Card read", "The same person can tap a registered card.", "NFC"],
        ["QR pass", "PIN next", "The pass identifies them. Their PIN confirms the punch.", "QR + PIN"],
        ["Clocked out", "17:06", "The day closes on the same attendance record.", "Clocked out"]
      ];
      const stages = [
        ["01 Biometric registration", "360 facial capture", "The owner registers a face with consent. The camera stays visible. Landmarks follow the jaw, eyes, nose and mouth. Five angles build the template.", true],
        ["02 NFC identification", "Tap a registered card", "The card carries a random link. The station reads it and asks the employee to confirm clock-in or clock-out.", false],
        ["03 Clock in and out", "Attendance recorded", "The station shows the time and a clear success state. The punch is the record, whichever method they used.", false],
        ["04 Workforce view", "Hours and activity", "The owner sees who is in, out, late or absent, then working hours and overtime from those punches.", false]
      ];
      const nav = document.querySelector("#demo-nav");
      const stageNav = document.querySelector("#stage-nav");
      let index = 0;
      let stageIndex = 0;
      frames.forEach((frame, frameIndex) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = frame[0];
        button.onclick = () => show(frameIndex);
        nav.appendChild(button);
      });
      stages.forEach((frame, frameIndex) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = frame[0].slice(0, 2);
        button.onclick = () => showStage(frameIndex);
        stageNav.appendChild(button);
      });
      function show(next) {
        index = next;
        const frame = frames[index];
        document.querySelector("#demo-kicker").textContent = frame[0];
        document.querySelector("#demo-title").textContent = frame[1];
        document.querySelector("#demo-body").textContent = frame[2];
        document.querySelector("#demo-chip").textContent = frame[3];
        [...nav.children].forEach((button, buttonIndex) => button.classList.toggle("on", buttonIndex === index));
      }
      function showStage(next) {
        stageIndex = next;
        const frame = stages[stageIndex];
        document.querySelector("#stage-kicker").textContent = frame[0];
        document.querySelector("#stage-title").textContent = frame[1];
        document.querySelector("#stage-body").textContent = frame[2];
        document.querySelector("#stage-scan").hidden = !frame[3];
        [...stageNav.children].forEach((button, buttonIndex) => button.classList.toggle("on", buttonIndex === stageIndex));
      }
      function paintClock() {
        document.querySelector("#hero-clock").textContent = new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit" }).format(new Date());
      }
      show(0);
      showStage(0);
      paintClock();
      setInterval(() => show((index + 1) % frames.length), 2600);
      setInterval(paintClock, 1000);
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
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoUrl}" width="34" height="34" alt="${BRAND.product}"><span>CLOK <em>IT</em></span></a><nav><a class="btn quiet" href="/login">Business login</a></nav></header>
    <main>
      <p class="kicker">Business onboarding</p>
      <h1>Register your business</h1>
      <p class="lead">Owner or authorised representative only. After email verification you pay business setup (${setupProductLabel()}) on Paystack. That covers NFC access cards, business cards, Google review kit, QR clock-in, and monthly employee time plus salary reports once maintenance is active. Red Face internal accounts stay complimentary.</p>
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
          <label><input type="radio" name="plan" value="business" checked> Setup ${setupProductLabel()} + maintenance ${subscriptionProductLabel()}. Includes NFC access cards, business cards, Google review kit, QR clock-in, and monthly employee time plus salary reports. Paid on Paystack after email verification. Red Face accounts are complimentary.</label>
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
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoUrl}" width="34" height="34" alt="${BRAND.product}"><span>CLOK <em>IT</em></span></a></header>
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
        <p>Unlocks NFC access cards, business cards, Google review kit, QR clock-in, and the path to monthly employee time plus salary reports. Pay via Paystack, then Red Face verifies and opens live stations.</p>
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
    <header class="top"><a class="brand" href="/"><img src="${BRAND.logoUrl}" width="34" height="34" alt="${BRAND.product}"><span>CLOK <em>IT</em></span></a><nav><a class="btn quiet" href="/login">Company login</a></nav></header>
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
    <header class="top"><a class="brand" href="/admin"><img src="${BRAND.logoUrl}" width="34" height="34" alt="${BRAND.product}"><span>CLOK <em>IT</em> REVIEW</span></a><nav><a class="btn quiet" href="/login">Company workspace</a><form method="post" action="/admin/logout" style="display:inline"><button class="btn quiet" type="submit">Sign out of admin</button></form></nav></header>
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
