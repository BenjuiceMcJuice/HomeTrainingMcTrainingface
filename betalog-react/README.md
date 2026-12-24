# betalog-react

The BetaLog app: React 19, Vite, Tailwind v4, Firebase. Live at betalog.co.uk.

```
npm install
npm run dev          # dev server, hot reload
npm run build        # production build into dist/
npm test             # unit tests for the pure functions in src/lib
npm run lint         # ESLint
npm run test:rules   # Firestore rules tests — needs Java and the Firebase CLI
```

To run it without signing in to the real Firebase project, see `dev/README.md`.

Notifications need `VITE_VAPID_PUBLIC_KEY`, in `.env.local` for a local run. Without it the app
hides the notifications card.

| Where | What |
|---|---|
| `src/` | The app. `CLAUDE.md` in the repo root lists every file and what it is for |
| `public/` | The service worker, manifest, and the public pages: `help.html`, `pyramid.html`, `comps.html`, `privacy.html` |
| `firestore.rules`, `rules/` | Security rules and their tests — deployed separately |
| `../docs/guides/betalog_sdlc.md` | How a change gets from here to production |
