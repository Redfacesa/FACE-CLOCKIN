# Clok It — App Store / Play Store listing pack

All upload-ready files are under `store-assets/`.

## Folders

| Folder | Use for |
| --- | --- |
| `iphone-1206x2622/` | App Store iPhone (1206×2622 and 1179×2556) |
| `ipad-2064x2752/` | App Store iPad 13" (2064×2752 and 2048×2732) |
| `header/` | App Store header / search creative (5244×2950 and 3840×1646) |
| `play-store/` | Google Play phone screenshots (1080×1920) |
| `raw/` | Source captures |

## Suggested iPhone upload order (9 shots)

1. `01-landing-1206x2622.png` — Proof of who showed up  
2. `04-station-1206x2622.png` — Floor station clock in / out  
3. `05-methods-1206x2622.png` — Face, NFC, QR, or PIN  
4. `06-overview-1206x2622.png` — Live workforce overview  
5. `07-reports-1206x2622.png` — Hours and estimated net  
6. `08-presence-1206x2622.png` — Zone occupancy  
7. `03-sign-in-1206x2622.png` — Company sign in  
8. `02-how-it-works-1206x2622.png` — How it works  
9. `09-privacy-1206x2622.png` — Privacy & biometrics  

Same set exists for iPad and Play Store with matching filenames.

## Header

- `header/header-5244x2950.png`
- `header/header-3840x1646.png`

## Listing copy (paste into App Store Connect)

**Name:** Clok It  

**Promotional text (170):**  
Proof of who showed up — face, NFC, QR or PIN clocking with branded hours and pay reports.

**Description:**  
Clok It is an identity-powered proof-of-action platform for workplaces.

Clock people in and out with face recognition, NFC cards, QR passes, or PIN. Run tablet stations on the floor. Manage employees, shifts, jobs, visitors, zones, assets, and branded payroll-ready reports from one company workspace.

How it works  
1. Enroll people and issue credentials (face optional with consent)  
2. Open a station on site  
3. Prove the action — clock, visitor entry/exit, jobs, asset handovers  
4. Report hours and estimated net per person (HTML + PDF)

Built for South African teams by Red Face (Pty) Ltd. Biometric matching uses protected templates inside your company only — not a shared face gallery. NFC, QR, and PIN always remain available.

**Keywords (100):**  
attendance,clock in,face recognition,NFC,QR,workforce,payroll,timesheet,kiosk,POPIA

**Support URL:** https://tryclockin.co.za/privacy  
**Marketing URL:** https://tryclockin.co.za  
**Copyright:** © 2026 Red Face (Pty) Ltd  
**Version:** 1.0  

## App Review information

Full Guideline 2.1 paste block + recording checklist:  
`store-assets/APP-REVIEW-NOTES-2.1.md`

**Quick links for reviewers:**  
Login: https://tryclockin.co.za/login  
Demo station: https://tryclockin.co.za/s/JAzjEHuwBXX5  
Privacy: https://tryclockin.co.za/privacy  

Put Red Face demo **email + password** in Sign-In Information **and** in Notes.  
Attach / link a physical-device screen recording that starts at cold launch.

## Important

- **Apple Watch:** skip — Clok It is not a Watch app.  
- **App Store binary:** screenshots alone are not enough. You need a native iOS build (Capacitor / WKWebView shell / TWA equivalent) that opens the product. A website-only URL cannot be submitted as an iOS app.  
- **Play Store:** a Trusted Web Activity or Capacitor Android build can wrap https://tryclockin.co.za.
