# App Store Connect — App Review Information (Guideline 2.1)

Paste into **App Review Information → Notes**.  
Also fill **Sign-In Information** with the same demo email + password.

Replace every `REPLACE_*` value before resubmitting.

---

## Paste block (Notes field)

```
Clok It — App Review notes (v1.0 build 3+)

1) SCREEN RECORDING
A physical-device screen recording is attached / linked here:
REPLACE_WITH_UNLISTED_VIDEO_URL
(Recording starts at cold launch → login → overview → employees → Face Clock / station clock-in → reports. No live customer data.)

2) PURPOSE & AUDIENCE
Clok It is a workforce attendance and proof-of-action app for businesses (shops, offices, security sites, restaurants, construction, healthcare).
Problem: workplaces need verifiable proof of who arrived, left, or performed an action — not only a paper timesheet.
Value: hybrid clock-in (face optional, plus NFC / QR / PIN), company-scoped employee management, live attendance overview, and branded hours/reports.
Publisher: Red Face (Pty) Ltd · https://tryclockin.co.za
Target audience: company owners, managers, and on-site supervisors. Floor workers use a shared station URL/device; they do not each create a consumer App Store account.

3) SETUP & ACCESS (demo)
Public site: https://tryclockin.co.za
Business login: https://tryclockin.co.za/login
Demo company account (admin/manager console, pre-verified, no payment/confirmation needed):
  Email: test@redface.co.za
  Password: Redfacepay2026#
Demo floor station (no password; open in-app browser / Safari if needed):
  https://tryclockin.co.za/s/JAzjEHuwBXX5
Privacy: https://tryclockin.co.za/privacy

Typical reviewer flow:
A. Launch Clok It → sign in with the demo credentials above.
B. Overview: present / absent / late metrics and recent activity.
C. Employees: sample people; face enrollment is consent-first (optional).
D. Open Face Clock / station: clock in with PIN or face on the demo station (camera permission used only for face clock/enrollment).
E. Reports: open attendance / hours report preview.
F. Account deletion request: Settings → contact Red Face, or email info@redface.co.za with subject “Delete Clok It company account” (workspace deletion is fulfilled by Red Face; employee biometric erasure is available in-app under the employee record).

4) EXTERNAL SERVICES USED FOR CORE FUNCTIONALITY
- Cloudflare Workers + D1 + R2 + Vectorize — app hosting, database, file storage, face-template matching (tenant-isolated)
- Hostinger Mail / SMTP — transactional email (verification, receipts)
- Paystack — business setup / subscription checkout (web billing; not Apple IAP). Demo Red Face workspace is complimentary and does not require payment to review core features.
- No third-party consumer social login. No shared cross-company face gallery.

5) REGIONAL DIFFERENCES
Core features are the same in all regions. Primary market is South Africa (pricing shown in ZAR; Paystack checkout). English UI. Biometric handling follows POPIA principles (consent, tenant isolation, erasure tools). No region-locked feature sets for App Review.

6) REGULATED / PROTECTED MATERIAL
Clok It processes workplace attendance and optional biometric templates as special personal information under South African POPIA.
We do not claim medical-device status, government ID issuance, or third-party licensed biometric patents beyond our own implementation.
Customer privacy reference: https://tryclockin.co.za/privacy
Support: info@redface.co.za

BUSINESS MODEL NOTE (Guideline 3.2)
This app is for businesses and their employees (B2B SaaS). End customers subscribe via the website (Paystack). There are no digital goods sold through Apple IAP in this version. If Apple prefers Custom App / unlisted distribution for employer-only tools, we can discuss; the current submission is intended for public discovery of the Clok It business product with a working demo account.
```

---

## Sign-In Information (required fields)

| Field | Value |
| --- | --- |
| Username / email | `test@redface.co.za` |
| Password | `Redfacepay2026#` |
| Contact phone | Red Face support number you use with Apple |
| Notes | Same paste block as above (or shorter: “Use Notes; demo station URL included”) |

Confirm the demo company is **approved / unlocked** so reviewers are not stuck on “setup unpaid” or “awaiting approval”.

---

## Screen recording checklist (physical iPhone, latest iOS)

Record **one continuous clip**, ~2–4 minutes:

1. Cold launch Clok It from Home Screen  
2. Login with demo email/password  
3. Overview / attendance metrics  
4. Employees list → open one person (show face consent / Register Face if safe on demo)  
5. Face Clock or station: open camera OR use PIN clock-in so the flow completes  
6. Reports screen  
7. Optional: Billing page showing Paystack is web checkout (do **not** complete a real charge)  
8. Stop recording  

Upload to an **unlisted** YouTube / Vimeo / iCloud link and put the URL in item 1 of the Notes.

---

## Before you hit Resubmit

- [ ] Demo credentials work on a physical iPhone in the **submitted binary** (not only Safari)
- [ ] Binary loads **https://tryclockin.co.za** (not workers.dev)
- [ ] Camera permission prompt appears and face/PIN clock works on device
- [ ] Screenshots show the **running app**, not only marketing art
- [ ] Notes + Sign-In Information filled
- [ ] Screen recording URL in Notes
- [ ] No unpaid gate blocking the demo tenant

### Known App Store risk (fix if rejected again)

Apple Guideline **5.1.1(v)** expects **in-app account deletion** when the product offers account creation (`/signup`). Today Clok It supports **employee erasure / face consent withdraw** in-app, but **company workspace deletion** is support-led. If Apple cites that next, add an in-app “Delete company account” request flow before the following resubmission.
