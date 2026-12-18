# Proposal: Fix Android Keypad Auto-Close & Add GitHub Auto-Release Updates

## Why
1. **Broken numeric/text input on Android:** Tapping any numeric input inside `KeyboardScrollView` (Sets, Reps, KG, Body Weight, Profile targets, Geofence coordinates/radius) immediately closes the Android soft keyboard. `KeyboardScrollView` conditionally removes `refreshControl` (`onRefresh && keyboardHeight === 0 ? <RefreshControl /> : undefined`) when `keyboardDidShow` fires, which re-parents Android's native `SwipeRefreshLayout` and blurs the focused `TextInput`.
2. **No automated GitHub release & update notification:** Installing new versions currently requires manual local builds. Pushing a version update to `https://github.com/ashok135/gymMobileapp.git` should automatically build a release Android APK via GitHub Actions and notify installed apps that a new version is available for 1-tap download.

## What Changes
- Fix `KeyboardScrollView` in `src/components/keyboard-scroll-view.tsx` so `RefreshControl` stays stably mounted (toggling `enabled={keyboardHeight === 0}`) and `registerFocusedInput` / context values remain stable across keyboard state changes.
- Add an in-app GitHub Releases update checker service (`src/services/appUpdater.ts`) and UI banner/button in the app root & Settings screen (`src/app/_layout.tsx`, `src/app/(tabs)/settings.tsx`) that compares `Constants.expoConfig.version` against `ashok135/gymMobileapp` latest GitHub Release.
- Add a GitHub Actions workflow (`.github/workflows/release-apk.yml`) that builds the Android release APK and publishes a GitHub Release automatically on push to `main` (when version changes or manually triggered/tagged).

## Capabilities
### New Capabilities
- `mobile-input-focus`: Stable Android keyboard focus across all `KeyboardScrollView` screens and numeric `TextInput` fields.
- `github-app-updates`: Automated GitHub Actions APK release pipeline and in-app "New version available" prompt.
