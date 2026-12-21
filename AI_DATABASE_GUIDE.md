# LifeTraker Firestore integration guide

LifeTraker uses Firebase Authentication with Firestore REST requests. The mobile application has read and scoped write operations in `src/services/firebaseSync.ts`, and uses `src/services/firestore-mapper.ts` to convert JavaScript values to and from Firestore REST value representations.

## Independent development

1. Create a development Firebase project, enable Email/Password authentication and create a Firestore database.
2. Configure both Firebase client settings in `.env` using the provided example.
3. Configure security rules before connecting the application. For the ordinary `users/{uid}` document, access should be limited to the authenticated owner. A shared group has different access requirements; explicitly authorize its members and deny everyone else. Do not relax rules to make an integration work.
4. Create a disposable test account and verify that a second user cannot read or edit the first user's document. Verify shared-group authorization separately.
5. Use a compatible web workspace deployment for embedded screens.

The repository does not include a complete, independently validated Firestore ruleset. Use a separate development project for integration tests; never test permissions against real user data.

## Data model

| Field | Purpose |
| --- | --- |
| workouts / names / meta | Daily workout sets, exercise names, timer state and notes |
| schedule / workoutPlans | Weekly splits and exercise plan definitions |
| food / dietPlan | Nutrition and meal logs |
| budget / budgetSettings / splitGroups | Budget and shared expenses |
| study / studySettings / profileInfo | Study progress and user preferences |

Date keys are `YYYY-MM-DD`, budget month keys are `YYYY-MM`, and weekday keys run from 0 (Sunday) to 6 (Saturday).

## External AI tools

An assistant should act only with explicit user authorization and least-privilege access. A UID or Firebase client API key does not grant database access. Never copy passwords, refresh tokens, service-account JSON or real records into a chat prompt. Prefer a scoped server-side tool that verifies the requesting user, redacts sensitive fields, and performs specific permitted operations. Keep writes narrow using Firestore update masks; do not overwrite the entire user document.

The project includes a user-visible schema sharing screen; it is a schema guide, not a complete AI integration or an authentication service.
