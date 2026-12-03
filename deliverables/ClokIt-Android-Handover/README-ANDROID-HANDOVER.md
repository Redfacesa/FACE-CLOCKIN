# Clok It — Android / Play Store handover

**App:** Clok It · **Publisher:** Red Face (Pty) Ltd · **Package:** `za.co.redface.tryclockin`

Everything August / the Android deploy team needs is in this folder. No other folders required.

## 1. What the app is (important)

Clok It is **not** a native Java attendance app. The product runs at **https://tryclockin.co.za**.
The Android project is a thin Kotlin WebView shell that opens that URL (camera permission granted for Face Clock).

- Production URL in `MainActivity.kt`: `https://tryclockin.co.za`
- Package: `za.co.redface.tryclockin`
- minSdk 26 · targetSdk 35

## 2. App icon

| File | Use |
| --- | --- |
| `icon/play-store-icon-512x512.png` | Play Console app icon (512×512) |
| `icon/app-icon-master-1024x1024.png` | Master icon artwork |
| `res/mipmap-*` | Ready to copy into `app/src/main/res/` — already copied into the repo project |
| `res/mipmap-anydpi-v26/` | Adaptive icon (foreground art on `#070709`) |

The Android manifest is already wired:

```xml
android:icon="@mipmap/ic_launcher"
android:roundIcon="@mipmap/ic_launcher_round"
android:label="Clok It"
```

## 3. Play Store images

| File | Use |
| --- | --- |
| `play-store/icon-512x512.png` | Store listing icon |
| `play-store/feature-graphic-1024x500.png` | Feature graphic (1024×500) |
| `play-store/screenshots/*.png` | Phone screenshots, 1080×1920, upload in numbered order 01 → 09 |

Suggested order: 01 landing · 04 station · 05 methods · 06 overview · 07 reports · 08 presence · 03 sign-in · 02 how-it-works · 09 privacy

## 4. Build & deploy

1. Open `mobile/android` in Android Studio.
2. Confirm `app/src/main/res` contains the mipmap icon set (it does in this repo).
3. Build a **signed AAB** (Play App Signing) with your release keystore.
4. Upload to Play Console with the images and copy in `store-assets/LISTING.md`.

## 5. Test account (for Play review)

- Login: https://tryclockin.co.za/login
- Email: **test@redface.co.za**
- Password: **Redfacepay2026#**
- Demo station: https://tryclockin.co.za/s/JAzjEHuwBXX5

Pre-verified demo workspace — no payment or email confirmation needed.
