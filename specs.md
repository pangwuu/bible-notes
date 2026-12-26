# Bible Notes: Product & Technical Specification

This describes the app as it is built today. Visual rules are in [`DESIGN.md`](./DESIGN.md); setup and commands are in [`README.md`](./README.md).

## 1. Overview

A personal Bible study journal for iOS, Android and web. Each note is attached to one or more passages and structured by a template, by default the Swedish Method (key idea, question, application). Users can add mutual friends, read each other's shared notes, and see when a friend has noted an overlapping passage.

The client talks directly to Firebase Auth, Cloud Firestore and the Bible text APIs. The only server code is `api/esv.js`, a Vercel function that adds the ESV token, so access control rests entirely on `firestore.rules`.

### Out of scope
- Groups or study circles (friendships are one-to-one)
- Comments and threaded discussion
- Push notifications (notifications are in-app only)
- Social login (email and password only)
- Reading plans, streaks, reminders, audio
- In-app account deletion

## 2. Notes

### 2.1 Content
- **Passage**: a list of segments, each a contiguous range within one book. A range may cross chapters. Required before a note can be saved to Firestore.
- **Title**: optional; the passage is shown when there is none.
- **Sections**: one Markdown body per template section, with optional linked verses.
- **Tags**: up to 5, stored lowercase.
- **Visibility**: `friends` or `private`. New notes use the default from Settings (initially `friends`), or `private` when the social features are off.

### 2.2 Templates
Built in: Swedish Method, SOAP Study, Inductive Method, Head Heart Hands, Blank Note (`src/constants/templates.ts`). Users can create custom templates with 1 to 10 sections, stored on their user document. Switching template keeps existing writing; a setting controls whether moved text is labelled with its old section name. Deleting a template can be undone.

### 2.3 Saving
- Every change is written to a draft on the device about 800 ms after typing stops.
- A note already in Firestore is also synced about 3 s after typing stops, and at least every 15 s during continuous typing.
- A **new** note is created in Firestore only when the user leaves the editor. Creating a note notifies friends, so this avoids alerting them to half-written notes.
- A draft is removed once the server has the same content. Unfinished drafts are offered on the next visit and expire after 30 days.

### 2.4 Deleting
Deleting moves the note to `deleted_notes`, with an undo bar. Recently Deleted lists these notes to restore or remove for good. Notes older than 30 days are purged when that list is loaded, because there is no scheduled job.

### 2.5 Browsing
The Notes tab shows a bookshelf, a book list, all notes, or tags. Shelves can be arranged by testament, genre, recency, volume of notes or alphabetically. Notes can be searched, filtered by tag and visibility, and sorted by last edited, created or canonical order. Wide screens show books and notes side by side. On tablets and laptops a header button switches to one pane with Books, All and Tags, as on phones, and that device remembers the choice.

On tablets and laptops, writing or reading a note shows its passage on the left and the note on the right. Each side scrolls on its own, and in a browser the divider can be dragged. A button in the header stacks the passage above the note instead, for every note on that device, until it is pressed again. Phones, including on their side, always keep the passage above the note and have no button.

## 3. Bible text

### 3.1 Sources
`fetchPassageText` in `src/services/bibleService.ts` resolves a passage as follows:

1. **Device cache**, keyed `bible_cache_{versionId}_{usfm reference}`. The exact reference is tried first, then the cached whole chapters that contain it (John 3:16-18 from John 3), if every chapter needed is there. On web this is IndexedDB, because one full Bible fills the `localStorage` quota; native apps use AsyncStorage.
2. **Network**: ESV from the Crossway API through `api/esv.js`, KJV from Firestore, every other translation from the YouVersion Platform API.
3. **On failure**: an older cached copy if there is one, otherwise an error. It never substitutes a different translation.

Supported translations: ESV (default), NIV, NASB, NIrV, AMP, BSB, WEB, ASV, FBV, LSV, GNV, CPDV, KJV. The list is in `src/constants/bibleVersions.ts`.

### 3.2 Offline downloads
Settings offers full downloads of BSB and KJV from the `bibles` collection in Firestore into the device cache. Only public-domain texts qualify; the licensed editions may be cached per passage but not downloaded in bulk. A translation may be offered only if it is in the supported list above and all 1,189 of its chapters are seeded. A download counts as complete only when every chapter was saved; otherwise Settings shows how many were.

### 3.3 Reader
- Verse numbers, verse layout (printed paragraphs or one verse per line), text size, font and line spacing are adjustable.
- The same settings apply to related passages and to the preview opened from a verse reference in a note.
- Selected verses can be linked into a note section. Settings control where the link is inserted and whether the view moves to the note.
- Cross references are bundled with the app and work offline.

## 4. Friends

- **Search** needs at least 3 characters and matches `search_tokens` (built from name and username), then exact username.
- **Requests** are `pending` until accepted. Sending a request to someone who has already requested you accepts theirs. Requests can be declined or cancelled, and friends removed.
- **Requests appear on the Friends tab**, not in notifications.
- **Turning off Social & Friends** hides the Friends tab, notifications and friend activity, and makes new notes private. Notes already shared stay shared.

### 4.1 Overlaps
Two notes overlap when they have segments in the same book whose chapter and verse ranges intersect (`src/services/noteOverlapService.ts`). For each friend and book, the client queries shared notes by `passage.books` and compares segments locally.

### 4.2 Notifications
The author's client writes a `friend_note_exists` notification to each friend with an overlapping shared note when:
- a `friends` note is created
- a note changes from `private` to `friends`
- the passage of a `friends` note changes

The document ID is `{noteId}_{recipientUid}`, so each friend gets at most one notification per note. `friend_request` and `friend_accept` exist as types but nothing creates them, and the rules would reject them.

## 5. Accounts and settings

Email and password sign-up, sign-in and password reset. Usernames are unique: 3 to 20 lowercase letters, digits or underscores. Uniqueness is checked by the client, not by the security rules.

| Group | Settings |
|---|---|
| Reading and text | Font and line spacing (Bible and notes), Bible text size, verse numbers, verse layout, note text size |
| Bible and offline | Preferred translation, Bible download, clear passage cache |
| Notes and editor | Default template, linked verse placement, move to note after linking, scroll to the cursor after formatting (web), show the "To Bible" button, label moved text |
| Dashboard and opening screen | Opening screen, section order and visibility, number of recent, overlapping and other friend notes |
| Friends and sharing | Social & Friends, default visibility |

The Settings tab lists these groups with their current values, along with Recently Deleted and sign out. On web, an install guide is also shown until the app runs from the home screen.

### 5.1 Where preferences are kept
- Display preferences are saved in the profile's `settings` and copied to the device for offline use. The profile's value wins. Each change writes only its own `settings.<field>`, so a device with an old copy cannot undo a choice made elsewhere.
- Pane widths and the last chapter read stay on the device. Profiles are readable by every signed-in user, so nothing about what someone reads or writes goes in `settings`.
- When another account signs in on the same device, the previous account's preferences are cleared.
- Choices that older versions kept only on the device are uploaded once per account, for fields the profile doesn't have yet.
- iPhones and iPads zoom the page when a text box with text below 16 is focused. When note text is smaller than that, the editor caps the page scale while it is open, on those devices only.
- The opening screen applies once per launch or sign-in, and only when the app is opened at the Dashboard. Links to other pages are left alone.

## 6. Firestore data model

Timestamps are Firestore `Timestamp`s. Types are in `src/types/`.

### 6.1 `users/{uid}`
```typescript
interface UserDocument {
  id: string;
  uid: string; // same value as id
  username: string;
  display_name: string;
  full_name: string; // alias for display_name
  default_visibility: 'friends' | 'private';
  default_template_id?: string;
  enable_friends?: boolean;
  preferred_translation?: BibleTranslation;
  preferred_version_id?: number;
  settings?: UserSettings;
  custom_templates?: NoteTemplate[];
  search_tokens?: string[];
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

### 6.2 `notes/{noteId}`
```typescript
interface NoteDocument {
  id: string;
  user_id: string;
  author_username?: string;
  author_display_name?: string;
  title?: string;
  passage: {
    display: string; // "John 3:16, Romans 8:1–8"
    books: string[];
    segments: Array<{
      book: string;
      start_chapter: number;
      start_verse: number;
      end_chapter: number;
      end_verse: number;
    }>;
  };
  template_id?: string;
  template_name?: string;
  sections?: Array<{
    id: string;
    title: string;
    icon?: string;
    color?: string;
    content: string;
    verse_references?: object[]; // verses linked into the section
  }>;
  content: string; // all sections as one Markdown document
  light_content: string; // Swedish Method sections, kept alongside `sections`
  question_content: string;
  arrow_content: string;
  tags: string[];
  visibility: 'friends' | 'private';
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

### 6.3 `deleted_notes/{noteId}`
A deleted note under its original ID, with the time it was deleted.

### 6.4 `friendships/{smallerUid_largerUid}`
The sorted ID guarantees one document per pair.
```typescript
interface FriendshipDocument {
  id: string;
  user_ids: string[];
  status: 'pending' | 'accepted';
  requested_by: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

### 6.5 `notifications/{noteId_recipientUid}`
```typescript
interface NotificationDocument {
  id: string;
  user_id: string; // recipient
  type: 'friend_note_exists' | 'friend_request' | 'friend_accept';
  related_note_id?: string;
  related_user_id: string; // author
  related_user_name: string;
  passage_summary?: string;
  read: boolean;
  created_at: Timestamp;
}
```

### 6.6 `bibles/{translation}/chapters/{BOOK}_{chapter}`
Public-domain chapters (for example `bibles/BSB/chapters/JHN_3`), written by the seed script.

## 7. Security rules

Summary of `firestore.rules`:

| Collection | Read | Write |
|---|---|---|
| `users` | Any signed-in user, whole document, so private data must not be stored there | Owner creates and updates; no deletes |
| `notes` | Owner; accepted friends if `visibility` is `friends` | Owner; a note cannot be moved to another user |
| `deleted_notes` | Owner | Owner creates and deletes; no updates |
| `friendships` | Either member | Requester creates as `pending`; only the recipient can accept; either member deletes |
| `notifications` | Recipient | Note author creates, for an accepted friend and a note they own; recipient updates or deletes |
| `bibles` | Public | Admin SDK only |

`database.rules.json` denies all access to the Realtime Database, which the app does not use.

## 8. Screens

| Route | Purpose |
|---|---|
| `(auth)/login`, `(auth)/register` | Sign in, reset password, create an account |
| `(tabs)/index` | Dashboard: unfinished drafts, then recent notes, friends' activity and a past reflection in the chosen order |
| `(tabs)/notes` | Notes browser |
| `(tabs)/bible` | Bible reader; `?book=Romans&chapter=8` opens a chapter |
| `(tabs)/friends` | Friends, requests, search |
| `(tabs)/settings` | Settings menu and sign out |
| `settings/reading`, `bible`, `notes`, `dashboard`, `friends` | Settings pages |
| `note/[id]`, `note/edit` | Note with reader and overlap badges; editor |
| `templates`, `templates/[id]` | Manage and edit templates |
| `friend/[id]` | Friend profile and shared notes |
| `notifications` | Notification list |
| `recently-deleted` | Restore or remove deleted notes |
| `bible-versions` | About the translations |

Signed-out users are redirected to the auth screens.
