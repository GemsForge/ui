---
"@gemsforge/dev-console": minor
---

Keep the active synthetic test client: after a sign-in the console shows "Signed in as <label>" and keeps the select on that client across reloads, and clears it when the app's `isSignedIn` returns false (#141). Only the client's id and label are stored, never the token.
