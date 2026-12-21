# Contributing to LifeTraker Gym

Thanks for helping improve LifeTraker Gym.

## Getting started

1. Read the [README](README.md) and configure a separate development Firebase project if testing cloud features.
2. Fork or clone the repository and create a branch from main.
3. Use Node 22 and `npm ci --legacy-peer-deps` to install the locked dependency set.
4. Follow the Expo Router conventions in [AGENTS.md](AGENTS.md). Keep generated Android/iOS projects out of source control.

## Before opening a pull request

- Run `npx tsc --noEmit`.
- Run `node --experimental-strip-types --test tests/*.test.mjs`.
- For native UI changes, test on an Android development build; also test iOS if available.
- Describe the change, the motivation, the checks performed and any limitations.
- Add tests for changes to reusable pure business logic.

Small, focused changes are easier to review. Do not include passwords, credentials, real account data, location histories, financial records or personal screenshots.

## Releases

Maintainers should keep the version in `package.json` and `app.json` aligned, run validation and test the APK on a device before publishing a new version. Do not replace a published release or signing key casually: Android updates require consistent application identity and signing. Use a fresh tag for a new release.

## Good first contributions

- Expand regression tests for workout and timer calculations.
- Improve independent Firebase setup documentation and error messages.
- Improve accessibility for keyboard input, text scaling and screen-reader labels.

For vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue with sensitive details.
