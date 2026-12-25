# Tests

| Folder | What runs | What is faked |
|---|---|---|
| `tests/unit/` | One service, hook or component | Its direct dependencies |
| `tests/screens/` | One screen, driven the way a user would | Services, navigation |
| `tests/integration/` | Journeys across several real services | Firestore, by `inMemoryFirestore.ts` |
| `tests/rules/` | `firestore.rules` | Nothing: uses the Firestore emulator |

```bash
npm test                 # everything except the rules, which skip without an emulator
npm run test:coverage    # the same, with coverage thresholds
npm run test:rules       # the rules; needs Java, downloads the Firebase CLI on first run
```

## Writing tests

- **Import the code under test.** A test that checks a copy of the logic, or a value it built
  itself, passes even when the app is broken. If you can't make a test fail by breaking the app,
  it isn't testing the app.
- **Security belongs in `tests/rules/`.** The in-memory Firestore does not apply rules, so an
  integration test can show that a query works, never that it is allowed.
- **Give a bug a failing test before fixing it.**

## Coverage

`jest.config.js` counts every file in `src/` and `app/`, so a file no test imports shows as 0%
instead of being left out. Raise the thresholds when coverage rises.

## Not covered

- **Layout in the web editor.** jsdom has no layout, so caret scrolling and fitting around the
  on-screen keyboard need checking in a browser.
- **`scripts/`**, which are one-off generators and seeders.
