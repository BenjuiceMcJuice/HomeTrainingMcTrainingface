# BetaLog — Firebase Setup Guide

> Last updated: 2026-12-24

How the Firebase project behind BetaLog is set up, and how to build another one like it. The live
project is `betalog-340b3` (Spark, the free plan). The original March 2026 version of this guide
planned the build in phases; all of that is done.

---

## 1. Create the project

1. Go to [console.firebase.google.com](https://console.firebase.google.com/) and click **Add project**.
2. Leave Google Analytics off. Page views are counted by Cloudflare Web Analytics.

## 2. Authentication

**Build → Authentication → Get started**, then on **Sign-in method** enable:

- **Google**
- **Email/Password** — sign-up, sign-in and *Forgot password*, which sends Firebase's own reset email

On **Settings → Authorised domains**, add every host that offers Google sign-in: `betalog.co.uk` and
`betalog.pages.dev`. Wildcards are not accepted, so branch previews are not covered; use email there.

**Google sign-in in the installed app** needs more. An installed iPhone app keeps its own storage, so
the popup cannot come back to it, and the app uses the redirect flow through its own host instead.
Each host in `PROXIED_AUTH_HOSTS` (`src/lib/googleSignIn.js`) needs
`https://<host>/__/auth/handler` as an authorised redirect URI on the OAuth client. The steps are in
`betalog_deployment.md`, *Google sign-in on a host*.

## 3. Firestore

**Build → Firestore Database → Create database**, in **production mode**, region `europe-west2`
(London). The region cannot be changed later, and the privacy page names it.

## 4. Security rules

The rules are `betalog-react/firestore.rules`. Never edit them in the console: the file is the only
copy that is reviewed and tested. Deploy with the Firebase CLI:

```
cd betalog-react
firebase login                             # once per machine
firebase deploy --only firestore:rules
```

Test them first — see *Firestore Rules* in `betalog_sdlc.md`. In outline:

| Path | Who can do what |
|---|---|
| `users/{uid}` | The owner reads and writes. Another signed-in user can change only the `friends` list, which is how adding and removing works both ways |
| `users/{uid}/public/profile` | The owner writes. The owner and their friends read |
| `friendCodes/{code}` | Any signed-in user can look up a code they know, never list them. The owner creates and deletes their own |
| `competitions/{code}` | Any signed-in user can open a comp by its code. Only its organisers change it |
| `competitions/{code}/private/grades` | Organisers only — the grades hidden until the close |
| `competitions/{code}/entries/{uid}` | Entrants and organisers read. An entrant writes their own card, only while scoring is open |

`isAdmin()` names one UID, which can also read `users/{uid}` and the public profile for support. In
another project, change it to the owner's UID (and the matching check in `src/App.jsx`).

## 5. Register the web app

**Project settings → Your apps → `</>`**. Leave Firebase Hosting off: the app is hosted on Cloudflare
Pages. Copy the config into `betalog-react/src/lib/firebase.js`, but keep `authDomain` as the
`authDomainFor(...)` call, and change `FIREBASE_AUTH_DOMAIN` in `src/lib/googleSignIn.js` and the
upstream in `functions/__/auth/[[path]].js`. The project id is also in `betalog-react/.firebaserc`.

The config is public by design. Access is controlled by the rules and sign-in, not by keeping the
key secret.

## 6. What is stored where

An account is **one document**, not a set of collections:

```
users/{uid}                       sessions, exercises, routines, schedule, weightLog, athleteProfile,
                                  goals, drinkLog, offPeriods, weekScores, compEntries, friends
users/{uid}/public/profile        what friends see, rebuilt whenever the log changes
friendCodes/{code}                {uid, expiresAt}
competitions/{code}               the comp, with private/grades and entries/{uid} beneath it
```

The device's localStorage is what the app reads from. `src/lib/storage.js` is the only file that
talks to Firestore; every change is sent up a moment later, and signing in loads the cloud copy.
Moods, illness details and AI keys never leave the device. The full schema is
`docs/specs/betalog_data_model.md`.

## 7. Checking a new project

- [ ] Sign up and sign in with email, and with Google
- [ ] Log a session, sign in on a second device, and see it there
- [ ] Add a friend by code; each sees the other's profile
- [ ] Open a competition, enter it from the second account, and score a problem
