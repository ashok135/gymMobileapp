# Design: Fix Keypad Focus & Add GitHub Auto-Release Updates

## 1. Keypad Auto-Close Root Cause & Fix
- **File:** `src/components/keyboard-scroll-view.tsx`
- **Root Cause:** `refreshControlProp` toggled between `<RefreshControl ... />` and `undefined` whenever `keyboardHeight` changed from `0` to `> 0`. On Android, changing `refreshControl` from an element to `undefined` unmounts the native `SwipeRefreshLayout` wrapper around `ScrollView`, causing Android to blur the active `TextInput` and dismiss the soft keyboard immediately.
- **Solution:**
  - Always pass `<RefreshControl refreshing={refreshing} onRefresh={onRefresh} enabled={keyboardHeight === 0} ... />` whenever `onRefresh` is provided.
  - Store `keyboardHeight` in a ref (`keyboardHeightRef`) so `registerFocusedInput` has a stable identity (`[ensureInputVisible]` only) and wrap the context value in `useMemo`.
  - Keep `keyboardShouldPersistTaps="handled"` and avoid `keyboardDismissMode="on-drag"` triggering spurious dismissals during `ensureInputVisible` `scrollTo` (use `keyboardDismissMode="none"` or guard programmatic scroll).

## 2. GitHub Auto-Release Pipeline
- **File:** `.github/workflows/release-apk.yml`
- **Trigger:** `push` to `main` (checking if `v<version>` tag doesn't exist yet on GitHub) or `workflow_dispatch`.
- **Build:** Sets up Node 22 + Java 17 + Android SDK, runs `npm ci`, builds `android` release APK (`./gradlew assembleRelease`), and publishes a GitHub Release tagged `v<version>` using `softprops/action-gh-release` with `app-release.apk` attached.

## 3. In-App Update Checker
- **Service:** `src/services/appUpdater.ts`
  - Fetches `https://api.github.com/repos/ashok135/gymMobileapp/releases/latest` (10s timeout, silent on offline/rate-limit).
  - Compares semver (`1.0.1` > `1.0.0`) against `Constants.expoConfig?.version`.
  - Finds `.apk` asset `browser_download_url` (falling back to `html_url`).
- **UI:**
  - Root update modal/banner in `src/app/_layout.tsx` (checked once on app startup, dismissible per version).
  - "Check for Updates" row in `src/app/(tabs)/settings.tsx` showing current version and latest status.
