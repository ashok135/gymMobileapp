# LifeTraker Gym

A React Native / Expo application for tracking workouts, routines, nutrition logs, budgets and study progress. It connects to a Firebase-backed LifeTraker workspace and includes optional location-based gym check-in reminders.

[Download Android releases](https://github.com/ashok135/gymMobileapp/releases) · [Report an issue](https://github.com/ashok135/gymMobileapp/issues) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## What it provides

- Workout schedules, custom exercise splits, set and rep logging, timers and progress.
- Diet, budgeting and study screens integrated with a compatible LifeTraker web workspace.
- Optional gym arrival reminders using device location and notifications.
- Firebase email/password authentication and Firestore REST synchronization.
- GitHub-based update detection for stable Android APK releases.

The project is maintained in this repository. It is an early-stage application; downloads are not a measure of active users. Android APKs are available on the release page. iOS is supported by the source configuration but no iOS build is published here.

## Run it locally

Install Node.js 22 (the version used by the release workflow), npm, and Android Studio/Android SDK with a configured emulator or physical Android device. On macOS, Xcode is required for a local iOS build.

```sh
git clone https://github.com/ashok135/gymMobileapp.git
cd gymMobileapp
npm ci --legacy-peer-deps
cp .env.example .env
```

For an independent installation, fill in the Firebase values in your local `.env` before starting the app. See [configuration](#configuration-and-data) below.

```sh
npm run android
```

On macOS, use `npm run ios` for an iOS development build. To start the development server after installing a development build, use `npm start`. Background location and notification behavior must be tested on a compatible native build and device; Expo Go is not a complete substitute.

## Configuration and data

Create a dedicated Firebase project and enable Email/Password authentication and Firestore. Configure owner-scoped security rules for your project before allowing any real data. The application uses Firebase REST, not a server-side service account. Read the [database guide](AI_DATABASE_GUIDE.md) before configuring a real deployment.

| Variable | Description |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Your Firebase project ID. |
| `EXPO_PUBLIC_FIREBASE_WEB_API_KEY` | Your Firebase web client API key. Set it together with the project ID. |
| `EXPO_PUBLIC_WORKSPACE_URL` | Optional HTTPS URL of your compatible web workspace. |
| `EXPO_PUBLIC_GITHUB_REPOSITORY` | Optional `owner/repository` for your fork's APK update feed. |

Existing release defaults are preserved when no overrides are supplied. Forks and independent deployments should set their own Firebase and workspace endpoints so they do not use the maintainer's service. Expo public environment variables are bundled into the application and **must not contain secrets**. Restart the development build or rebuild the APK when changing configuration.

The diet, budget, study and workspace views require a compatible web service. This repository is the mobile client, not the complete web backend. The related web project is [Gym-Planer](https://github.com/ashok135/Gym-Planer).

Optional location tracking is disabled by default. Enable it only with informed consent; workout, location, financial and study information should be treated as personal data. Use disposable test accounts when developing.

## Architecture

```text
src/app/          Expo Router screens
src/components/   UI components and embedded workspace views
src/context/      App state and workout/session coordination
src/data/         Workout definitions and utility functions
src/services/     Firebase REST mapping, notifications, geofencing, updates
src/storage/      Local settings and session persistence
src/theme/        Application design system
tests/            Dependency-free regression tests
```

## Validate a change

```sh
npm ci --legacy-peer-deps
npx tsc --noEmit
node --experimental-strip-types --test tests/*.test.mjs
```

The test suite covers release version comparison and Firestore REST serialization. The GitHub validation workflow runs type checking and these tests for pull requests. Native permissions, authentication and synchronization need additional device and integration testing.

## Releases

`.github/workflows/release-apk.yml` builds an Android APK and publishes a GitHub release when a new version is pushed to main. The package and Expo app versions must match. Existing version tags are skipped on ordinary pushes. Fork maintainers must configure their own stable signing process before distributing updates. See [Contributing](CONTRIBUTING.md).

## Project status and contributions

Issues and pull requests are welcome. Useful improvements include offline behavior, accessible mobile screens, independent Firebase deployment instructions, test coverage and reliable native permission handling. Please do not include private user data or credentials in an issue.

The original application code is MIT-licensed; see [LICENSE](LICENSE). The Expo starter notice is preserved. Third-party libraries, remote exercise illustrations and imagery retain their own terms; this repository does not grant rights to redistribute them.
