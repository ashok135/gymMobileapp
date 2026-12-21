# Security policy

LifeTraker handles workout, account, financial, and optional location information. Treat all user records as private. This project has not undergone an independent security audit.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting feature for this repository if enabled. Otherwise, contact the maintainer through their GitHub profile and request a private reporting channel. Do not post exploit details, credentials or user records in a public issue.

## Deployment responsibilities

- Use a Firebase project you control; enforce authenticated, owner-scoped Firestore rules and review access to any shared collections.
- Never bundle service accounts, server API secrets, passwords or refresh tokens in Expo public environment variables. Firebase client configuration is not an authorization mechanism.
- Use HTTPS and review the trusted web workspace URL before allowing it to access personal information.
- Test location and notification permissions using test accounts and avoid committing real personal data.
- Preserve Android package identity and signing keys for upgrade compatibility. Restrict release write access to trusted maintainers.

## Known limitations

A full Firebase rules review, secure session-storage assessment, native-device testing and dependency security review remain necessary before real-world deployment. Do not assume the existence of source code or a release APK is evidence that all security controls have been validated.
