# Tasks

- [x] 1.1 Fix `KeyboardScrollView` in `src/components/keyboard-scroll-view.tsx` so `<RefreshControl>` stays stably mounted with `enabled={keyboardHeight === 0}` and `registerFocusedInput`/context value remain referentially stable.
- [x] 1.2 Audit `src/components/exercise-card.tsx`, `src/components/mood-energy-sheet.tsx`, `src/app/settings/profile.tsx`, and `src/app/settings/geofence.tsx` for any secondary keyboard focus or blur issues.
- [x] 2.1 Create `src/services/appUpdater.ts` to check `ashok135/gymMobileapp` latest GitHub Release and compare semver with `Constants.expoConfig.version`.
- [x] 2.2 Wire startup update prompt in `src/app/_layout.tsx` and manual "Check for Updates" row in `src/app/(tabs)/settings.tsx`.
- [x] 2.3 Add `.github/workflows/release-apk.yml` to automatically build `app-release.apk` and publish a GitHub Release on `main` push when a new version is detected.
- [x] 3.1 Run TypeScript typecheck (`npx tsc --noEmit`) and Expo/Android verification, commit, and push to `https://github.com/ashok135/gymMobileapp.git` (`main`).
