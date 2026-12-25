/**
 * Integration Test for Cloud Firestore Security Rules
 * Runs against the local Firestore Emulator using @firebase/rules-unit-testing
 */

import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const PROJECT_ID = 'bible-notes-rules-test';
const RULES_PATH = path.resolve(__dirname, '../../firestore.rules');

describe('Firestore Security Rules Integration (Emulator)', () => {
  let testEnv: RulesTestEnvironment | null = null;
  let originalFetchDescriptor: PropertyDescriptor | undefined;
  const isEmulatorAvailable = !!process.env.FIRESTORE_EMULATOR_HOST;

  beforeAll(async () => {
    if (!isEmulatorAvailable) {
      return;
    }
    // jest-expo/winter installs a stubbed global fetch that resolves to undefined;
    // @firebase/rules-unit-testing needs a real HTTP fetch to talk to the local emulator.
    originalFetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: (input: string | URL, init?: { method?: string; headers?: Record<string, string>; body?: string }) =>
        new Promise((resolve, reject) => {
          const url = new URL(typeof input === 'string' ? input : input.toString());
          const req = http.request(
            url,
            {
              method: init?.method || 'GET',
              headers: init?.headers,
            },
            (res) => {
              const chunks: Buffer[] = [];
              res.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
              res.on('end', () => {
                const rawBody = Buffer.concat(chunks).toString('utf8');
                const status = res.statusCode ?? 0;
                resolve({
                  ok: status >= 200 && status < 300,
                  status,
                  url: url.toString(),
                  text: async () => rawBody,
                  json: async () => JSON.parse(rawBody),
                });
              });
            }
          );
          req.on('error', reject);
          if (init?.body) {
            req.write(init.body);
          }
          req.end();
        }),
    });

    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    const hostPort = process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080';
    const [host, portStr] = hostPort.split(':');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
        host: host || 'localhost',
        port: parseInt(portStr || '8080', 10),
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
    if (isEmulatorAvailable) {
      if (originalFetchDescriptor) {
        Object.defineProperty(globalThis, 'fetch', originalFetchDescriptor);
      } else {
        delete (globalThis as any).fetch;
      }
    }
  });

  beforeEach(async () => {
    if (testEnv) {
      await testEnv.clearFirestore();
    }
  });

  const conditionalTest = isEmulatorAvailable ? test : test.skip;

  conditionalTest('unauthenticated read is rejected for users collection', async () => {
    if (!testEnv) return;
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const userRef = doc(unauthDb, 'users/user_123');
    await assertFails(getDoc(userRef));
  });

  conditionalTest('authenticated user can read any profile and update their own', async () => {
    if (!testEnv) return;
    const user1Db = testEnv.authenticatedContext('user_1').firestore();
    const user1Ref = doc(user1Db, 'users/user_1');
    const user2Ref = doc(user1Db, 'users/user_2');

    // Create own profile
    await assertSucceeds(setDoc(user1Ref, { username: 'userone' }));
    // Read another profile
    await assertSucceeds(getDoc(user2Ref));
    // Fail updating another profile
    await assertFails(updateDoc(user2Ref, { username: 'hacked' }));
    // Fail deleting own profile (prohibited by rule)
    await assertFails(deleteDoc(user1Ref));
  });

  conditionalTest('friend note visibility rules: non-friend cannot read private or friends note', async () => {
    if (!testEnv) return;
    // Setup note as admin
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, 'notes/private_note_1'), {
        user_id: 'alice',
        visibility: 'private',
        book: 'Romans',
      });
      await setDoc(doc(adminDb, 'notes/friend_note_1'), {
        user_id: 'alice',
        visibility: 'friends',
        book: 'Romans',
      });
    });

    const bobDb = testEnv.authenticatedContext('bob').firestore();
    // Cannot read Alice's private note
    await assertFails(getDoc(doc(bobDb, 'notes/private_note_1')));
    // Cannot read Alice's friends note because friendship does not exist
    await assertFails(getDoc(doc(bobDb, 'notes/friend_note_1')));
  });

  test('rule file exists and contains canonical helper definitions', () => {
    const content = fs.readFileSync(RULES_PATH, 'utf8');
    expect(content).toContain('function isAuthenticated()');
    expect(content).toContain('function isOwner(userId)');
    expect(content).toContain('function areFriends(uidA, uidB)');
    expect(content).toContain('match /notes/{noteId}');
    expect(content).toContain('match /friendships/{friendshipId}');
  });

  conditionalTest('deleted_notes: only the owner can trash, read, restore or purge', async () => {
    if (!testEnv) return;
    const ownerDb = testEnv.authenticatedContext('owner_1').firestore();
    const otherDb = testEnv.authenticatedContext('other_1').firestore();

    await assertSucceeds(setDoc(doc(ownerDb, 'deleted_notes/n1'), { user_id: 'owner_1' }));
    await assertFails(setDoc(doc(otherDb, 'deleted_notes/n2'), { user_id: 'owner_1' }));

    await assertSucceeds(getDoc(doc(ownerDb, 'deleted_notes/n1')));
    await assertSucceeds(getDoc(doc(ownerDb, 'deleted_notes/missing')));
    await assertFails(getDoc(doc(otherDb, 'deleted_notes/n1')));

    await assertFails(updateDoc(doc(ownerDb, 'deleted_notes/n1'), { title: 'edited' }));
    await assertFails(deleteDoc(doc(otherDb, 'deleted_notes/n1')));
    await assertSucceeds(deleteDoc(doc(ownerDb, 'deleted_notes/n1')));
  });

  conditionalTest('notifications: allows valid overlap notification and enforces sender, recipient, friendship, note ownership, read flag, and deterministic ID', async () => {
    if (!testEnv) return;
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const adminDb = context.firestore();
      await setDoc(doc(adminDb, 'friendships/alice_bob'), {
        user_ids: ['alice', 'bob'],
        status: 'accepted',
      });
      await setDoc(doc(adminDb, 'notes/note_alice_1'), {
        user_id: 'alice',
        visibility: 'friends',
      });
      await setDoc(doc(adminDb, 'notes/note_bob_1'), {
        user_id: 'bob',
        visibility: 'friends',
      });
    });

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const validPayload = {
      id: 'note_alice_1_bob',
      user_id: 'bob',
      type: 'friend_note_exists',
      related_note_id: 'note_alice_1',
      related_user_id: 'alice',
      related_user_name: 'Alice',
      passage_summary: 'Romans 8:28',
      read: false,
    };

    // Denied: random ID
    await assertFails(setDoc(doc(aliceDb, 'notifications/random_id_123'), validPayload));

    // Denied: spoofed related_user_id (doc ID still matches related_note_id + '_' + user_id)
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), {
        ...validPayload,
        related_user_id: 'charlie',
      })
    );

    // Denied: sending to yourself
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_alice'), {
        ...validPayload,
        id: 'note_alice_1_alice',
        user_id: 'alice',
      })
    );

    // Denied: sending to a non-friend
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_stranger'), {
        ...validPayload,
        id: 'note_alice_1_stranger',
        user_id: 'stranger',
      })
    );

    // Denied: pointing at someone else's note
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_bob_1_bob'), {
        ...validPayload,
        id: 'note_bob_1_bob',
        related_note_id: 'note_bob_1',
      })
    );

    // Denied: read: true
    await assertFails(
      setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), {
        ...validPayload,
        read: true,
      })
    );

    // Allowed: friend with deterministic ID owning the note
    await assertSucceeds(setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), validPayload));

    // Denied: second write to the same existing ID by the author (evaluated as update, which requires user_id == request.auth.uid)
    await assertFails(setDoc(doc(aliceDb, 'notifications/note_alice_1_bob'), validPayload));
  });

  const seed = async (docs: Record<string, Record<string, unknown>>) => {
    await testEnv!.withSecurityRulesDisabled(async (context) => {
      for (const [docPath, data] of Object.entries(docs)) {
        await setDoc(doc(context.firestore(), docPath), data);
      }
    });
  };
  const dbFor = (uid: string) => testEnv!.authenticatedContext(uid).firestore();
  const request = (overrides: Record<string, unknown> = {}) => ({
    id: 'alice_bob',
    user_ids: ['alice', 'bob'],
    requested_by: 'alice',
    status: 'pending',
    created_at: 1,
    updated_at: 1,
    ...overrides,
  });

  describe('friendships', () => {
    conditionalTest('a user can request friendship only as themselves, pending, under the pair id', async () => {
      const alice = dbFor('alice');
      const ref = doc(alice, 'friendships/alice_bob');
      await assertFails(setDoc(ref, request({ status: 'accepted' })));
      await assertFails(setDoc(ref, request({ requested_by: 'bob' })));
      await assertFails(setDoc(ref, request({ user_ids: ['bob', 'carol'] })));
      await assertFails(setDoc(ref, request({ user_ids: ['alice', 'bob', 'carol'] })));
      await assertFails(setDoc(ref, request({ user_ids: ['alice'] })));
      await assertSucceeds(setDoc(ref, request()));
    });

    conditionalTest('colluding accounts cannot forge a friendship with a third person', async () => {
      await assertFails(
        setDoc(doc(dbFor('alice'), 'friendships/alice_victim'), request({ user_ids: ['alice', 'bob'] }))
      );
    });

    conditionalTest('a user cannot befriend themselves', async () => {
      await assertFails(
        setDoc(doc(dbFor('alice'), 'friendships/alice_alice'), request({ user_ids: ['alice', 'alice'] }))
      );
    });

    conditionalTest('the sender cannot accept their own request', async () => {
      await seed({
        'friendships/alice_bob': request(),
        'notes/bob_note': { user_id: 'bob', visibility: 'friends' },
      });
      const alice = dbFor('alice');
      await assertFails(updateDoc(doc(alice, 'friendships/alice_bob'), { status: 'accepted' }));
      await assertFails(getDoc(doc(alice, 'notes/bob_note')));
    });

    conditionalTest('the recipient can accept, and only the status changes', async () => {
      await seed({ 'friendships/alice_bob': request() });
      const ref = doc(dbFor('bob'), 'friendships/alice_bob');
      await assertFails(updateDoc(ref, { status: 'accepted', user_ids: ['bob', 'carol'] }));
      await assertFails(updateDoc(ref, { status: 'accepted', requested_by: 'bob' }));
      await assertFails(updateDoc(ref, { requested_by: 'bob' }));
      await assertFails(updateDoc(ref, { status: 'blocked' }));
      await assertFails(updateDoc(doc(dbFor('carol'), 'friendships/alice_bob'), { status: 'accepted' }));
      await assertSucceeds(updateDoc(ref, { status: 'accepted', updated_at: 2 }));
    });

    conditionalTest('only members can read or remove a friendship, and either member can remove it', async () => {
      await seed({ 'friendships/alice_bob': request({ status: 'accepted' }) });
      await assertFails(getDoc(doc(dbFor('carol'), 'friendships/alice_bob')));
      await assertFails(deleteDoc(doc(dbFor('carol'), 'friendships/alice_bob')));
      await assertSucceeds(getDoc(doc(dbFor('alice'), 'friendships/alice_bob')));
      await assertSucceeds(deleteDoc(doc(dbFor('alice'), 'friendships/alice_bob')));
      await seed({ 'friendships/alice_bob': request() });
      await assertSucceeds(deleteDoc(doc(dbFor('bob'), 'friendships/alice_bob')));
    });
  });

  describe('notes', () => {
    conditionalTest('an accepted friend reads shared notes but never private ones', async () => {
      await seed({
        'friendships/alice_bob': request({ status: 'accepted' }),
        'notes/shared': { user_id: 'alice', visibility: 'friends' },
        'notes/secret': { user_id: 'alice', visibility: 'private' },
      });
      const bob = dbFor('bob');
      const aliceNotes = query(collection(bob, 'notes'), where('user_id', '==', 'alice'));
      await assertSucceeds(getDoc(doc(bob, 'notes/shared')));
      await assertFails(getDoc(doc(bob, 'notes/secret')));
      await assertSucceeds(getDocs(query(aliceNotes, where('visibility', '==', 'friends'))));
      await assertFails(getDocs(aliceNotes));
    });

    conditionalTest('a pending friend cannot read shared notes', async () => {
      await seed({
        'friendships/alice_bob': request(),
        'notes/shared': { user_id: 'alice', visibility: 'friends' },
      });
      await assertFails(getDoc(doc(dbFor('bob'), 'notes/shared')));
    });

    conditionalTest('only the owner creates, edits and deletes, and ownership cannot be reassigned', async () => {
      const alice = dbFor('alice');
      const ref = doc(alice, 'notes/n1');
      await assertFails(setDoc(ref, { user_id: 'bob', visibility: 'private' }));
      await assertSucceeds(setDoc(ref, { user_id: 'alice', visibility: 'private' }));
      await assertFails(updateDoc(doc(dbFor('bob'), 'notes/n1'), { title: 'hijacked' }));
      await assertFails(deleteDoc(doc(dbFor('bob'), 'notes/n1')));
      await assertFails(updateDoc(ref, { user_id: 'bob' }));
      await assertSucceeds(updateDoc(ref, { title: 'mine' }));
      await assertSucceeds(deleteDoc(ref));
    });
  });

  conditionalTest('notifications are readable and editable only by their recipient', async () => {
    await seed({ 'notifications/n1': { user_id: 'bob', related_user_id: 'alice', read: false } });
    await assertFails(getDoc(doc(dbFor('alice'), 'notifications/n1')));
    await assertFails(deleteDoc(doc(dbFor('alice'), 'notifications/n1')));
    await assertSucceeds(updateDoc(doc(dbFor('bob'), 'notifications/n1'), { read: true }));
    await assertSucceeds(deleteDoc(doc(dbFor('bob'), 'notifications/n1')));
  });

  conditionalTest('scripture is public to read and closed to client writes', async () => {
    const chapter = 'bibles/WEB/chapters/JHN_3';
    await seed({ [chapter]: { verses: [] } });
    await assertSucceeds(getDoc(doc(testEnv!.unauthenticatedContext().firestore(), chapter)));
    await assertFails(setDoc(doc(dbFor('alice'), chapter), { verses: ['changed'] }));
  });
});
