# Indifit for Android

The [web app](../web) in a Tauri shell, for Android 8 and newer. [ADR-010](../../docs/adr/010-android-app.md) has the decisions behind it.

## Install

Take the `android-app` artifact of an [Android run](https://github.com/atb00ker/indifit/actions/workflows/android.yml), unpack it and open the APK on the phone. Android asks before it installs apps from outside a store. Each run signs with a new key, so remove an older build first.

The app asks for the address of an Indifit server when it starts.

## Build

Install JDK 21, the Android SDK with an NDK, and the Rust targets. Then set the two paths and build.

```bash
rustup target add aarch64-linux-android
export ANDROID_HOME=~/Android/Sdk NDK_HOME=~/Android/Sdk/ndk/<version>
make apk
```

The APK is in `gen/android/app/build/outputs/apk/universal/release`. To reach a server on your computer, run `adb reverse tcp:4000 tcp:4000`, start `make dev` and connect to `http://localhost:4000`.

## Layout

| Path | Responsibility |
| --- | --- |
| `src/lib.rs` | Starts the web view |
| `tauri.conf.json` | Name, version and Content Security Policy |
| `capabilities/` | What the pages may ask of the shell |
| `gen/android` | The Android project. Tauri made it once, and the manifest, themes and `MainActivity.kt` are ours |
| `tests/smoke.sh` | Opens the app on an emulator and connects it to a small server |

Android refuses the version `0.0.0` of the other packages, so `tauri.conf.json` has its own.

The icon comes from the [brand kit](../../docs/brand/README.md): `icons/icon.png` is the square tile at 512 px, and the launcher icons in `gen/android` are copies of `docs/brand/icons/android`.
