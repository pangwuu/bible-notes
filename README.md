# Bible Notes

A distraction-free Bible study journal for iOS, Android, and web. Built with **Expo (SDK 57)**, **React Native**, and **Firebase**, centered on structured reflection templates, starting with the **Swedish Method**.

| | |
|---|---|
| **Platforms** | iOS, Android, web (installable as a PWA) |
| **Auth** | Email / password (Firebase Auth) |
| **Data** | Cloud Firestore, with AsyncStorage for drafts and caches |
| **Design** | Warm dark "parchment" theme, see [`DESIGN.md`](./DESIGN.md) |

For behaviour, data schemas and security rules in detail, see [`specs.md`](./specs.md).

---

## What is the Swedish Method?

Each study note captures three kinds of reflection on a passage:

| Section | Meaning |
|---|---|
| **Key Idea** | Fresh understanding, insights, or what stands out |
| **Question** | Difficulties, hard sayings, or topics for further study |
| **Application** | Practical steps to live out the passage |

---

## Features

### Study notes
- Built-in templates: **Swedish Method**, **SOAP Study**, **Inductive Method**, **Head Heart Hands**, **Blank Note**
- Custom templates with up to 10 sections; switching template keeps what you have written
- Markdown content, with a rich-text editor and formatting buttons on web
- Drafts saved on the device as you type, and offered back if a note was left unfinished
- Up to 5 tags per note, with suggestions
- Per-note visibility (`friends` / `private`) with a default in Settings
- Deleted notes stay in Recently Deleted for 30 days

### Notes browser
- Browse as a bookshelf, a book list, all notes, or by tag; books and notes sit side by side on wide screens
- On tablets and laptops, keep the passage open beside the note while writing or reading it
- Search, sort, and filter by tag or visibility

### Bible reader
- Bible tab for reading any chapter, and a reader embedded in notes
- Passage picker for single verses, cross-chapter ranges and multiple passages
- Thirteen translations, with verse-number, layout and text-size settings
- Verse actions, including linking verses into a note section
- Cross references from [OpenBible.info](https://www.openbible.info/labs/cross-references/) (CC BY 4.0)
- Passages are cached after first read; public-domain translations can be downloaded in full

### Personalising
- Font, line spacing and text size, set separately for the Bible and for notes
- Dashboard sections in any order, each of which can be hidden, with 3, 5 or 10 recent, overlapping and friend notes
- Open the app on the Dashboard, Notes, the Bible or the last chapter read
- Settings follow the account between devices

### Friends
- Find people by name or username
- Mutual friend requests, and profile pages listing a friend's shared notes
- Badges on a note when a friend has noted an overlapping passage
- In-app notifications when a friend shares a note that overlaps one of yours
- The whole social side can be turned off in Settings

---

## Tech stack

| Layer | Choice |
|---|---|
| App | React Native **0.86**, React **19**, Expo **SDK 57** |
| Routing | Expo Router (file-based, typed routes) |
| UI | React Native Paper + StyleSheet; Source Serif Pro for reading |
| Editor | Tiptap on web, native text input on iOS / Android |
| Backend | Firebase JS SDK v11: Auth and Cloud Firestore. No server code |
| Storage | AsyncStorage (with in-memory fallback) |
| Tests | Jest 29, Jest Expo, Testing Library, Firestore rules unit tests |

---

## Prerequisites

- **Node.js** 20.19.4+, 22.13+ or 24.3+ (required by React Native 0.86)
- **npm** (lockfile is npm-based)
- For native builds: Xcode (iOS) or Android Studio (Android)
- For `npm run test:rules` and deploying rules: the Firebase CLI. The tests fetch their own copy with `npx`, and the emulator needs Java

---

## Getting started

```bash
git clone https://github.com/pangwuu/bible-notes.git
cd bible-notes
npm install
npm run web
```

Firebase client config lives in `src/services/firebase.ts` and points at project `bible-notes-sweedish`. ESV works without any setup.

### Environment variables

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_YOUVERSION_APP_KEY` | YouVersion Platform app key. Every translation except ESV and KJV is fetched from YouVersion and needs it |
| `EXPO_PUBLIC_ESV_PROXY_URL` | Overrides the ESV proxy URL (default: the deployed site's `/api/esv`) |

Put it in a `.env` file at the repo root (gitignored):

```bash
EXPO_PUBLIC_YOUVERSION_APP_KEY=your_key_here
```

`EXPO_PUBLIC_` variables are compiled into the app bundle, so anyone with the app can read them.

---

## Scripts

| Command | Description |
|---|---|
| `npm run start` | Expo development server |
| `npm run web` | Development server, opened in the browser |
| `npm run ios` | Build and run the native iOS app |
| `npm run android` | Build and run the native Android app |
| `npm run build:web` | Static web export to `dist/` |
| `npm run typecheck` | TypeScript (`tsc --noEmit`) |
| `npm run test` | All Jest suites (rules tests are skipped without the emulator) |
| `npm run test:watch` | Jest watch mode |
| `npm run test:coverage` | Coverage report |
| `npm run test:rules` | Firestore rules tests in the emulator |
| `npm run build:crossrefs` | Regenerate `src/assets/crossrefs` from OpenBible.info data |
| `npm run build:startup-images` | Regenerate the iOS PWA launch images and their tags in `public/index.html` |

`scripts/seed/seedFirestoreBibles.js` fills Firestore with the BSB and KJV chapters behind KJV and the offline downloads. `scripts/privacy/removePublicEmails.js` removes emails that older versions stored in public profiles. Both need `firebase-admin` (not a project dependency; install it with `npm install --no-save firebase-admin@13`) and a service-account key, which must never be committed. Usage is documented at the top of each file.

---

## Project structure

```text
app/                      Screens (Expo Router)
  (auth)/                 login, register
  (tabs)/                 index (Dashboard), notes, bible, friends, settings
  note/                   [id] (detail and reader), edit
  templates/              index (manage), [id] (edit)
  settings/               reading, bible, notes, dashboard, friends (pages behind the Settings tab)
  friend/[id].tsx         Friend profile and shared notes
  notifications.tsx       Notification list
  recently-deleted.tsx    Restore or purge deleted notes
  bible-versions.tsx      About the translations
src/
  assets/crossrefs/       Generated cross-reference data
  components/             UI, including bibleReader/, passagePicker/, richEditor/, notes/, settings/
  constants/              Theme, templates, Bible books and versions
  context/                AuthContext
  hooks/                  Reader, editor and browser preferences, downloads
  services/               Firebase, notes, Bible text, friends, notifications
  state/                  Preferences, and undo state for deleted notes and templates
  types/                  Domain types
  utils/                  Passage parsing, validation, storage
tests/                    unit/, screens/, integration/, rules/
api/                      Vercel function that adds the ESV token on the server
plugins/                  Expo config plugin for Android storage size
scripts/                  Asset generators, Firestore seeding and maintenance
public/                   Web shell, PWA manifest, icons, launch images
.agents/, .claude/        Skills for AI coding agents (versions in skills-lock.json)
```

---

## Testing

```bash
npm run typecheck
npm run test
```

| Folder | Scope |
|---|---|
| `tests/unit` | Services, utilities and components |
| `tests/screens` | Whole screens with mocked services |
| `tests/integration` | Note, friend, overlap and notification journeys through the real services, over an in-memory Firestore |
| `tests/rules` | `firestore.rules` against the emulator |

---

## Deploying

| Surface | How |
|---|---|
| **Web** | `npm run build:web`; `vercel.json` sets caching and rewrites routes to `index.html` |
| **ESV proxy** | Deploys with the site from `api/esv.js`. Set `ESV_API_TOKEN` in the Vercel project's environment variables. Don't prefix it with `EXPO_PUBLIC_`: Expo copies those into the app bundle |
| **Mobile** | Native builds from `app.json` (scheme `biblenotes`). There is no EAS config in the repo |
| **Firestore** | `firebase deploy --only firestore:rules,firestore:indexes` |

---

## License

Private project (`"private": true` in `package.json`). All rights reserved unless otherwise stated by the repository owner.
