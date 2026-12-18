# github-app-updates Specification

## Purpose

TBD - created by archiving change fix-keypad-and-github-updates. Update Purpose after archive.

## Requirements

### Requirement: Automated GitHub APK Release on Push
Pushing a new release tag or version bump to `ashok135/gymMobileapp` on `main` SHALL automatically build an Android APK in GitHub Actions and publish it as a GitHub Release asset.

#### Scenario: Developer pushes a new version to GitHub
- **WHEN** a commit with a new `version` in `package.json` / `app.json` (or `v*` tag / workflow dispatch) is pushed to `main`
- **THEN** `.github/workflows/release-apk.yml` builds the Android release APK (`assembleRelease`) and creates a GitHub Release containing the `.apk` asset

### Requirement: In-App Update Notification & Download
Installed mobile apps SHALL check `ashok135/gymMobileapp` latest GitHub Release on launch (and on demand in Settings) and notify the user when a newer semantic version is available.

#### Scenario: Newer GitHub Release exists
- **WHEN** the latest GitHub Release tag (e.g., `v1.0.1`) is greater than the installed app version (e.g., `1.0.0`)
- **THEN** the app displays a non-blocking "New update available" banner/modal showing the new version and release notes
- **AND** tapping "Update Now" opens the `.apk` download URL (or release page) in the system browser/installer

#### Scenario: App is already up to date or offline
- **WHEN** the installed version matches or exceeds the latest release, or the network request fails
- **THEN** no update banner is shown and normal app usage is unaffected
